// Runs as the root "preinstall" script. The repo uses npm workspaces; installing with pnpm
// or yarn rebuilds node_modules in a different layout without the generated Prisma client,
// which leaves the API unable to start. Stop early with a clear message instead.
const agent = process.env.npm_config_user_agent || '';

if (!agent.startsWith('npm/')) {
  const used = agent.split('/')[0] || 'trình quản lý gói khác';
  console.error(
    [
      '',
      `  Dự án này dùng npm, không dùng ${used}.`,
      '  Hãy xóa thư mục node_modules (và pnpm-workspace.yaml nếu có), rồi chạy:',
      '',
      '    npm install',
      '',
    ].join('\n'),
  );
  process.exit(1);
}
