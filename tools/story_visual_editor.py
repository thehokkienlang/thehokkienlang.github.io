"""Edit the visible parts of a story paragraph without serializing its untouched HTML."""
from __future__ import annotations

from dataclasses import dataclass
from difflib import SequenceMatcher
import html
import re
import unicodedata

from content_harmonisation import SourceHTML
from check_stored_sandhi_tones import non_final_open_tone4


@dataclass
class Atom:
    text: str
    ranges: list
    kind: str = 'text'
    identity: str = ''
    node: object = None
    reading_node: object = None
    reading: str = ''
    tone_only: bool = False
    start: int = 0
    end: int = 0
    link: object = None

    def key(self):
        return (self.kind, self.identity if self.kind == 'ruby' else self.text)


def utf16_length(value):
    return len(value.encode('utf-16-le')) // 2


def codepoint_index(value, offset):
    if type(offset) is not int or not 0 <= offset <= utf16_length(value):
        raise ValueError('Invalid paragraph selection.')
    try:
        return len(value.encode('utf-16-le')[:offset*2].decode('utf-16-le'))
    except UnicodeDecodeError as error:
        raise ValueError('A paragraph selection may not split a character.') from error


def inner_bounds(source, node):
    return source.index('>', node.start) + 1, source.rfind('</', node.start, node.end)


def visible_children(node):
    return ''.join(child.visible() for child in node.children)


def paragraph_atoms(source):
    tree = SourceHTML(source)
    paragraphs = [node for node in tree.root.children if node.tag == 'p']
    if len(paragraphs) != 1:
        raise ValueError('The visual editor needs one story paragraph.')
    atoms, links = [], {}

    def walk(node, link=None):
        if node.tag in {'rt','rp','script','style'}:
            return
        if node.tag == 'a':
            footnote = re.fullmatch(r'_ftnref([1-9][0-9]*)', node.attrs.get('id',''))
            if footnote:
                atoms.append(Atom('[^'+footnote[1]+']',[(node.start,node.end)],'footnote',node=node))
                return
            if node.attrs.get('href'):
                link = node
                links[f'link-{node.start}'] = node
        if node.tag == 'ruby':
            readings = [child for child in node.children if child.tag == 'rt']
            if len(readings) != 1:
                raise ValueError('A ruby word needs exactly one reading to edit it visually.')
            reading_node = readings[0]
            base, reading = node.visible(), visible_children(reading_node)
            tone_only = bool(re.fullmatch(r'[1-5ˆˋˊˉꞈˎˏˍ`\-\s]*', reading))
            atoms.append(Atom(base,[(node.start,node.end)],'ruby',f'ruby-{node.start}',node,
                              reading_node,reading,tone_only,link=link))
            return
        if node.tag == '#text':
            raw = source[node.start:node.end]
            for match in re.finditer(r'&(?:#[xX][0-9a-fA-F]+|#[0-9]+|[A-Za-z][A-Za-z0-9]+);|.', raw, re.S):
                value = html.unescape(match[0])
                # The shared IME presents apostrophes as ’. Keep the author's source byte
                # underneath that display choice instead of rewriting it on the first keystroke.
                if value == "'":
                    value = '’'
                location = (node.start+match.start(),node.start+match.end())
                if value.isspace():
                    if atoms and atoms[-1].kind == 'text' and atoms[-1].text == ' ':
                        atoms[-1].ranges.append(location)
                    else:
                        atoms.append(Atom(' ',[location]))
                else:
                    atoms.append(Atom(value,[location]))
            return
        if node.tag == 'br':
            atoms.append(Atom('\n',[(node.start,node.end)]))
            return
        for child in node.children:
            walk(child,link)

    walk(paragraphs[0])
    while atoms and atoms[0].kind == 'text' and atoms[0].text == ' ':
        atoms.pop(0)
    while atoms and atoms[-1].kind == 'text' and atoms[-1].text == ' ':
        atoms.pop()
    position = 0
    for atom in atoms:
        atom.start, atom.end = position, position + len(atom.text)
        position = atom.end
    return paragraphs[0], atoms, links


def html_editor_model(source):
    _, atoms, links = paragraph_atoms(source)
    text = ''.join(atom.text for atom in atoms)
    annotations = []
    for atom in atoms:
        if atom.kind != 'ruby':
            continue
        annotations.append({'id':atom.identity, 'start':utf16_length(text[:atom.start]),
                            'end':utf16_length(text[:atom.end]), 'base':atom.text,
                            'reading':atom.text+atom.reading if atom.tone_only else atom.reading,
                            'kind':'hangul' if atom.tone_only else 'hanri',
                            'hint':atom.node.attrs.get('title',''),
                            'linkId':f'link-{atom.link.start}' if atom.link else None})
    return {'text':text, 'annotations':annotations,
            'links':{key:{'href':node.attrs.get('href',''), 'title':node.attrs.get('title','')}
                     for key,node in links.items()}}


def copy_html_paragraph(source):
    """A paragraph's HTML for pasting elsewhere: the same ruby, links and hints, without what may occur once.

    A footnote reference belongs to one place in the story and the large initial to its first paragraph.
    """
    cuts = []

    def walk(node):
        if node.tag == 'a' and re.fullmatch(r'_ftnref[1-9][0-9]*', node.attrs.get('id', '')):
            cuts.append((node.start, node.end))
            return
        if node.tag == 'span' and node.attrs.get('class', '').split() == ['story-initial']:
            start, end = inner_bounds(source, node)
            cuts.extend([(node.start, start), (end, node.end)])
        for child in node.children:
            walk(child)

    walk(SourceHTML(source).root)
    for start, end in sorted(cuts, reverse=True):
        source = source[:start] + source[end:]
    return source


def _attribute(source, node, name, value):
    end = source.index('>',node.start) + 1
    tag = source[node.start:end]
    pattern = r'(?<![\w:-])'+name+r'\s*=\s*("[^"]*"|\x27[^\x27]*\x27|[^\s>]+)'
    replacement = name+'="'+html.escape(value,quote=True)+'"'
    if re.search(pattern,tag,re.I):
        tag = re.sub(pattern,lambda _:replacement,tag,count=1,flags=re.I)
    else:
        tag = tag[:-1]+' '+replacement+'>'
    return node.start,end,tag


def edit_html_paragraph(source, edits, converter):
    if not isinstance(edits,dict) or not isinstance(edits.get('text'),str):
        raise ValueError('The visual paragraph draft is missing its text.')
    text = edits['text']
    if '\0' in text or len(text) > 100_000:
        raise ValueError('A paragraph must contain at most 100,000 characters without control characters.')
    paragraph, old_atoms, links = paragraph_atoms(source)
    original = ''.join(atom.text for atom in old_atoms)
    old_by_id = {atom.identity:atom for atom in old_atoms if atom.kind=='ruby'}
    supplied = edits.get('annotations',[])
    if not isinstance(supplied,list):
        raise ValueError('Paragraph readings must be a list.')
    annotations = []
    used_ids = set()
    for item in supplied:
        start, end = codepoint_index(text,item.get('start')),codepoint_index(text,item.get('end'))
        if not 0 <= start < end <= len(text) or item.get('base') != text[start:end]:
            raise ValueError('A paragraph reading does not match its visible word.')
        reading = item.get('reading')
        if not isinstance(reading,str) or not reading or any(char in reading for char in '<>\0\r\n'):
            raise ValueError('Enter a TLI reading for each annotated word.')
        identity = item.get('id','')
        old = old_by_id.get(identity)
        if old is None or old.text != text[start:end]:
            identity = ''
        elif identity in used_ids:
            raise ValueError('A preserved word may occur only once in its paragraph.')
        used_ids.add(identity)
        annotations.append({'start':start,'end':end,'base':text[start:end],'reading':reading,
                            'id':identity,'kind':item.get('kind','hanri')})
    annotations.sort(key=lambda item:item['start'])
    if any(left['end']>right['start'] for left,right in zip(annotations,annotations[1:])):
        raise ValueError('Paragraph readings may not overlap.')

    # Recover untouched words after a paste or broad selection. These are exact HTML atoms,
    # not authoring readings inferred from the page; their original bytes are retained.
    equal_ranges = SequenceMatcher(None,original,text,autojunk=False).get_matching_blocks()
    # Picking another reading for the same visible word in the IME replaces its controller
    # entry. Reattach that reading to the existing ruby rather than discarding its hints.
    for item in annotations:
        if item['id']:
            continue
        for atom in old_atoms:
            if atom.kind != 'ruby' or atom.identity in used_ids or atom.text != item['base']:
                continue
            if any(match.a <= atom.start and atom.end <= match.a+match.size
                   and match.b+atom.start-match.a == item['start'] for match in equal_ranges):
                item['id'] = atom.identity
                used_ids.add(atom.identity)
                break
    recovered = []
    for atom in old_atoms:
        if atom.kind not in ('ruby','footnote') and len(atom.text)==1:
            continue
        if atom.identity and atom.identity in used_ids:
            continue
        for match in equal_ranges:
            if match.a <= atom.start and atom.end <= match.a+match.size:
                start = match.b+atom.start-match.a
                end = start+len(atom.text)
                if not any(start<item['end'] and item['start']<end for item in annotations+recovered):
                    recovered.append({'start':start,'end':end,'old':atom})
                break
    tokens = {item['start']:item for item in annotations+recovered}
    new_atoms, position = [], 0
    while position < len(text):
        item = tokens.get(position)
        if item:
            old = item.get('old')
            if old:
                atom = Atom(text[position:item['end']],[],old.kind,old.identity,reading=old.reading)
            elif item['id']:
                atom = Atom(item['base'],[],'ruby',item['id'],reading=item['reading'])
            else:
                atom = Atom(item['base'],[],'new-ruby',reading=item['reading'])
            atom.start,atom.end = position,item['end']
            new_atoms.append(atom)
            position = item['end']
            continue
        footnote = re.match(r'\[\^([1-9][0-9]*)\]',text[position:])
        value = footnote[0] if footnote else text[position]
        atom = Atom(value,[],'footnote' if footnote else 'text')
        atom.start,atom.end = position,position+len(value)
        new_atoms.append(atom)
        position = atom.end

    def render_fragment(atoms):
        parts = []
        for atom in atoms:
            if atom.kind == 'ruby':
                # Moved preserved words carry their source markup, not a fresh conversion.
                old = old_by_id[atom.identity]
                value = source[old.node.start:old.node.end]
                if atom.reading != old.reading:
                    reading = _reading_content(old,atom.reading)
                    start,end = inner_bounds(source,old.reading_node)
                    value = value[:start-old.node.start]+html.escape(reading)+value[end-old.node.start:]
                parts.append(('html',value))
            elif atom.kind == 'new-ruby':
                # This reading comes from user input or an IME choice for newly edited text.
                if non_final_open_tone4(atom.reading):
                    raise ValueError('Readings must keep Taipei sandhi digits.')
                is_hanri = bool(re.search(r'[\u3400-\u9fff\U00020000-\U000323af]',atom.text))
                parts.append(('tli','['+atom.text+atom.reading+']' if is_hanri else atom.reading))
            elif atom.kind == 'footnote':
                number = re.fullmatch(r'\[\^([1-9][0-9]*)\]',atom.text)[1]
                label = number.translate(str.maketrans('0123456789','⁰¹²³⁴⁵⁶⁷⁸⁹'))
                parts.append(('html',f'<a href="#_ftn{number}" id="_ftnref{number}">{label}</a>'))
            else:
                parts.append(('tli',atom.text))
        result, chunk = [], ''
        def flush():
            nonlocal chunk
            if not chunk:
                return
            if non_final_open_tone4(chunk):
                raise ValueError('Typed text must keep Taipei sandhi digits.')
            leading = re.match(r'^\s*',chunk)[0]
            trailing = re.search(r'\s*$',chunk)[0]
            core = chunk.strip()
            if not core:
                result.append(html.escape(chunk))
            elif re.search(r'[\u1100-\u11ff\u3130-\u318f\uac00-\ud7ff\u3400-\u9fff\U00020000-\U000323af]',core):
                if '<' in core or '>' in core:
                    raise ValueError('Use the paragraph text field for TLI text, without angle brackets.')
                result.append(leading+converter.convert_hangul_to_html(core,'plain')['html']+trailing)
            else:
                result.append(html.escape(chunk))
            chunk = ''
        for kind,value in parts:
            if kind == 'tli':
                chunk += value
            else:
                flush()
                result.append(value)
        flush()
        return ''.join(result)

    patches = []
    for operation,a,b,c,d in SequenceMatcher(None,[atom.key() for atom in old_atoms],
                                            [atom.key() for atom in new_atoms],autojunk=False).get_opcodes():
        if operation == 'equal':
            for old,new in zip(old_atoms[a:b],new_atoms[c:d]):
                if old.kind == 'ruby' and new.reading != old.reading:
                    # Recovered atoms carry the original rt text; explicit readings carry the full form.
                    reading = _reading_content(old,new.reading)
                    if reading != old.reading:
                        start,end = inner_bounds(source,old.reading_node)
                        patches.append((start,end,html.escape(reading)))
            continue
        ranges = [span for atom in old_atoms[a:b] for span in atom.ranges]
        insertion = old_atoms[a].ranges[0][0] if a<len(old_atoms) else (
            old_atoms[-1].ranges[-1][1] if old_atoms else inner_bounds(source,paragraph)[0])
        replacement = render_fragment(new_atoms[c:d])
        if ranges:
            for index,(start,end) in enumerate(ranges):
                patches.append((start,end,replacement if index==0 else ''))
        elif replacement:
            patches.append((insertion,insertion,replacement))
    metadata = edits.get('links',{})
    if not isinstance(metadata,dict):
        raise ValueError('Word links must be a mapping.')
    for identity,values in metadata.items():
        if identity not in links or not isinstance(values,dict):
            raise ValueError('A word link no longer matches this paragraph.')
        node = links[identity]
        tag_start,tag_end = node.start,source.index('>',node.start)+1
        tag = source[tag_start:tag_end]
        for name in ('href','title'):
            value = values.get(name,node.attrs.get(name,''))
            if not isinstance(value,str) or any(char in value for char in '\0\r\n'):
                raise ValueError('Use plain text for word links and gloss hints.')
            if name=='href' and value and not value.startswith(('https://','http://','#','/')):
                raise ValueError('Use a web address or local link for a word.')
            if value != node.attrs.get(name,''):
                # Compose changes to both attributes on the same original start tag.
                fake = type('Tag',(),{'start':0})()
                _,_,tag = _attribute(tag,fake,name,value)
        if tag != source[tag_start:tag_end]:
            patches.append((tag_start,tag_end,tag))
    hints = edits.get('hints',{})
    if not isinstance(hints,dict):
        raise ValueError('Reading hints must be a mapping.')
    for identity,value in hints.items():
        if identity not in old_by_id or not isinstance(value,str) or any(char in value for char in '\0\r\n'):
            raise ValueError('A reading hint does not match its word.')
        node = old_by_id[identity].node
        if value != node.attrs.get('title',''):
            patch = _attribute(source,node,'title',value)
            if not any(start<patch[1] and patch[0]<end for start,end,_ in patches):
                patches.append(patch)
    patches.sort(key=lambda item:(item[0],item[1]))
    if any(left[1]>right[0] for left,right in zip(patches,patches[1:])):
        raise ValueError('The selected word and text edits overlap. Apply the text edit before editing its details.')
    output = source
    for start,end,value in reversed(patches):
        output = output[:start]+value+output[end:]
    return output


def _reading_content(old, reading):
    full = old.text+old.reading if old.tone_only else old.reading
    canonical = lambda value: re.sub(r'(?<=[가-힣ᄀ-ᇿꥠ-꥿ힰ-퟿])3', '', unicodedata.normalize('NFC',value.replace("'",'’').translate(
        str.maketrans({'ˆ':'1','ꞈ':'1','ˋ':'2','ˎ':'2','`':'2','ˊ':'4','ˏ':'4','ˉ':'5','ˍ':'5'}))))
    if reading in (old.reading,full) or canonical(reading) == canonical(full):
        return old.reading
    if non_final_open_tone4(reading):
        raise ValueError('Readings must keep Taipei sandhi digits.')
    if old.tone_only:
        if not reading.startswith(old.text):
            raise ValueError('Keep the displayed Hangul in its reading; edit the paragraph to change the syllable.')
        reading = reading[len(old.text):]
        values = {'1':'ꞈ','2':'ˎ','3':'','4':'ˏ','5':'ˍ'}
    else:
        values = {'1':'ˆ','2':'ˋ','3':'','4':'ˊ','5':'ˉ'}
    return canonical(reading).translate(str.maketrans(values))
