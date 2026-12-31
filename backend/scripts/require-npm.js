// Runs as the "preinstall" script. Installing with pnpm or yarn can skip Prisma client
// generation or alter node_modules layout, which leaves the API unable to start.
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
