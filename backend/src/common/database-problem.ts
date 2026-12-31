// The refusals Prisma reports by code that a person can act on. No Nest imports: the unit
// tests cannot load them.
const PROBLEMS: Record<string, { status: number; message: string }> = {
  P2002: {
    status: 409,
    message: 'Dữ liệu này đã tồn tại, hãy kiểm tra lại',
  },
  P2003: {
    status: 400,
    message:
      'Mục liên quan không còn tồn tại hoặc đang được dùng ở nơi khác, hãy tải lại trang',
  },
  P2025: {
    status: 404,
    message: 'Không tìm thấy dữ liệu, hãy tải lại trang rồi thử lại',
  },
};

/** null = not the sender's doing, so it stays a server error. */
export const databaseProblem = (code?: string) => PROBLEMS[code ?? ''] ?? null;
