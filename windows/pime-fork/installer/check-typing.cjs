// Types into the installed TLI without Windows' text service (docs/windows-installer-plan.md,
// check 4): connects to the running launcher's pipe as TliTextService.dll does, one JSON message
// per line, and checks that 킈쟣븡 then Space commits 去食飯. This proves that the launcher, its
// Node backend and TLI all start and talk, under the new names. It cannot show an app working.
//
//   node check-typing.cjs [seconds to wait for the launcher, default 60] [pipe folder]
//
// The pipe folder defaults to TLI's own; "PIME" tries the client against an installed PIME
// that serves a development copy of TLI.
'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const net = require('node:net');
const path = require('node:path');

const identity = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'identity.json'), 'utf8'));
const profile = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'pime', 'tli', 'ime.json'), 'utf8'));
const pipe = `\\\\.\\pipe\\${process.env.USERNAME}\\${process.argv[3] || identity.names.folder}\\Launcher`;
const waitSeconds = Number(process.argv[2] || 60);
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

async function connect() {
  const deadline = Date.now() + waitSeconds * 1000;
  for (;;) {
    try {
      return await new Promise((resolve, reject) => {
        const socket = net.connect(pipe, () => resolve(socket));
        socket.once('error', reject);
      });
    } catch (error) {
      if (Date.now() > deadline) throw new Error(`No launcher on ${pipe} after ${waitSeconds} s (${error.code})`);
      await sleep(500);
    }
  }
}

(async () => {
  const started = Date.now();
  const socket = await connect();
  console.log(`connected to ${pipe} after ${((Date.now() - started) / 1000).toFixed(1)} s`);
  socket.setEncoding('utf8');
  let buffered = '';
  const waiting = [];
  socket.on('data', chunk => {
    buffered += chunk;
    for (let at = buffered.indexOf('\n'); at >= 0; at = buffered.indexOf('\n')) {
      const line = buffered.slice(0, at).trim();
      buffered = buffered.slice(at + 1);
      if (line) waiting.shift()?.(line);
    }
  });
  let sequence = 0;
  const send = (method, fields = {}, timeout = 30000) => new Promise((resolve, reject) => {
    const seqNum = (sequence += 1);
    const timer = setTimeout(() => reject(new Error(`no reply to ${method} in ${timeout / 1000} s`)), timeout);
    waiting.push(line => {
      clearTimeout(timer);
      const reply = JSON.parse(line);
      assert.equal(reply.seqNum, seqNum, `reply to ${method}`);
      resolve(reply);
    });
    socket.write(`${JSON.stringify({ method, seqNum, ...fields })}\n`);
  });
  const event = char => ({
    keyCode: char === ' ' ? 0x20 : char.toUpperCase().charCodeAt(0),
    charCode: char.charCodeAt(0), keyStates: new Array(256).fill(0), repeatCount: 1, scanCode: 0, isExtended: false,
  });
  const press = async char => {
    if (!(await send('filterKeyDown', event(char))).return) return null;
    const reply = await send('onKeyDown', event(char));
    await send('filterKeyUp', event(char));
    return reply;
  };

  // The first message starts the Node backend, which loads the dictionary.
  const init = await send('init', { id: profile.guid, isWindows8Above: true, isMetroApp: false, isUiLess: false, isConsole: false }, 60000);
  assert.equal(init.success, true, 'the backend knows TLI by its profile GUID');
  const activated = await send('onActivate', { isKeyboardOpen: true });
  assert.equal(activated.setSelKeys, '123456789', 'TLI answered the activation');
  console.log(`TLI ready after ${((Date.now() - started) / 1000).toFixed(1)} s`);
  let reply;
  for (const char of 'zmlwigqmd') reply = await press(char);
  assert.equal(reply.compositionString, '킈쟣븡');
  assert.match(reply.candidateList[0], /^去食飯/);
  reply = await press(' ');
  assert.equal(reply.commitString, '去食飯 ');
  socket.end();
  console.log('OK: the installed launcher, its Node backend and TLI type 킈쟣븡 + Space as 去食飯.');
})().catch(error => { console.error(error); process.exitCode = 1; });
