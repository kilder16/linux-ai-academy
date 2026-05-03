/* groups - Muestra los grupos a los que pertenece un usuario */
export function groups(args, flags, shell, fs, term) {
  const user = args[0] || (shell.isRoot ? 'root' : shell.user);

  const passwd = fs.read('/etc/passwd') || '';
  const passwdLine = passwd.split('\n').find(l => l.startsWith(user + ':'));
  const primaryGid = passwdLine ? passwdLine.split(':')[3] : null;

  const groupFile = fs.read('/etc/group') || '';
  const groupLines = groupFile.split('\n').filter(Boolean);

  const result = [];
  if (primaryGid) {
    const primary = groupLines.find(l => l.split(':')[2] === primaryGid);
    if (primary) result.push(primary.split(':')[0]);
  }
  for (const l of groupLines) {
    const gp = l.split(':');
    const members = (gp[3] || '').split(',').filter(Boolean);
    if (members.includes(user) && !result.includes(gp[0])) {
      result.push(gp[0]);
    }
  }
  if (!result.length) {
    term.writeln(`groups: '${user}': no such user`);
    return 1;
  }
  term.writeln(result.join(' '));
  return 0;
}
