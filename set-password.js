// Sets the password everyone types to open Noor Dashboard. Run it with Set-Password.bat.
// Only a salted scrypt hash is kept, in data/password.json on this computer (never on GitHub).
// Setting a new password also signs everyone out.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const AUTH_FILE = path.join(__dirname, 'data', 'password.json');
const MIN_LENGTH = 8;

function passwordRecord(password) {
  const salt = crypto.randomBytes(16);
  return {
    salt: salt.toString('hex'),
    hash: crypto.scryptSync(password, salt, 64).toString('hex'),
    secret: crypto.randomBytes(32).toString('hex'),
    setAt: new Date().toISOString(),
  };
}

function savePassword(password, file = AUTH_FILE) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(passwordRecord(password), null, 2));
}

// Reads a line without showing what is typed.
function askHidden(prompt) {
  return new Promise(resolve => {
    const stdin = process.stdin;
    let value = '';
    process.stdout.write(prompt);
    stdin.setRawMode(true);
    stdin.setEncoding('utf8');
    stdin.resume();
    const onData = text => {
      for (const ch of text) {
        if (ch === '\r' || ch === '\n') {
          stdin.setRawMode(false);
          stdin.pause();
          stdin.removeListener('data', onData);
          process.stdout.write('\n');
          resolve(value);
          return;
        }
        if (ch === '\u0003') { process.stdout.write('\nCancelled.\n'); process.exit(1); }
        if (ch === '\u007f' || ch === '\b') {
          if (value) { value = value.slice(0, -1); process.stdout.write('\b \b'); }
          continue;
        }
        value += ch;
        process.stdout.write('*');
      }
    };
    stdin.on('data', onData);
  });
}

async function main() {
  console.log('Set the password for Noor Dashboard.');
  console.log('Everyone who opens the dashboard types this password. At least ' + MIN_LENGTH + ' characters.\n');
  for (;;) {
    const first = await askHidden('New password:    ');
    if (first.length < MIN_LENGTH) { console.log('Use at least ' + MIN_LENGTH + ' characters.\n'); continue; }
    const second = await askHidden('Type it again:   ');
    if (first !== second) { console.log('The two passwords are different. Try again.\n'); continue; }
    savePassword(first);
    console.log('\nPassword saved. Anyone who was signed in has to sign in again with the new password.');
    return;
  }
}

if (require.main === module) {
  if (!process.stdin.isTTY) { console.log('Run Set-Password.bat by double-clicking it.'); process.exit(1); }
  main();
}

module.exports = { savePassword };
