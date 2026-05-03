/* id - Muestra UID, GID y grupos del usuario
   Sin args usa el usuario actual; con un arg, el usuario indicado.
   Lee /etc/passwd y /etc/group para los datos. */
export function id(args, flags, shell, fs, term) {
  const user = args[0] || (shell.isRoot ? 'root' : shell.user);

  const passwd = fs.read('/etc/passwd') || '';
  const passwdLine = passwd.split('\n').find(l => l.startsWith(user + ':'));
  if (!passwdLine) {
    term.writeln(`id: '${user}': no such user`);
    return 1;
  }
  const pwParts = passwdLine.split(':');
  const uid = pwParts[2];
  const gid = pwParts[3];

  const groupFile = fs.read('/etc/group') || '';
  const groupLines = groupFile.split('\n').filter(Boolean);

  // Grupo primario
  const primaryLine = groupLines.find(l => l.split(':')[2] === gid);
  const primaryName = primaryLine ? primaryLine.split(':')[0] : gid;

  // Grupos suplementarios
  const supplementary = [];
  for (const l of groupLines) {
    const gp = l.split(':');
    const gname = gp[0];
    const ggid = gp[2];
    const members = (gp[3] || '').split(',').filter(Boolean);
    if (members.includes(user) && ggid !== gid) {
      supplementary.push(`${ggid}(${gname})`);
    }
  }

  let groupsStr = `${gid}(${primaryName})`;
  if (supplementary.length) groupsStr += ',' + supplementary.join(',');

  term.writeln(`uid=${uid}(${user}) gid=${gid}(${primaryName}) groups=${groupsStr}`);
  return 0;
}
