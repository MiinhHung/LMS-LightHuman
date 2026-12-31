import { RoleCode } from '@prisma/client';
import { isEmail } from 'class-validator';
import * as XLSX from 'xlsx';

const MANAGEMENT_ROLES: RoleCode[] = [RoleCode.ADMIN, RoleCode.HR_ADMIN];

export interface AccountChange {
  actorId: string;
  actorRoles: RoleCode[];
  targetId: string;
  targetRoles: RoleCode[];
  /** Left out, or empty, when the roles stay as they are. */
  nextRoles?: RoleCode[];
  nextIsActive?: boolean;
}

/** Why this change to an account is refused, or null when it is allowed. */
export function accountChangeProblem(change: AccountChange): string | null {
  // Otherwise HR could reset an ADMIN's password and sign in as that ADMIN.
  if (
    change.targetRoles.includes(RoleCode.ADMIN) &&
    !change.actorRoles.includes(RoleCode.ADMIN)
  ) {
    return 'Chỉ Quản trị viên hệ thống (ADMIN) mới được sửa tài khoản ADMIN';
  }
  if (change.actorId !== change.targetId) return null;

  // Nobody can lock themselves out of the screens needed to undo the change.
  if (change.nextIsActive === false) {
    return 'Bạn không thể tự khóa tài khoản của mình';
  }
  const { nextRoles } = change;
  const dropsOwnRole =
    !!nextRoles?.length &&
    MANAGEMENT_ROLES.some(
      (role) => change.targetRoles.includes(role) && !nextRoles.includes(role),
    );
  return dropsOwnRole ? 'Bạn không thể tự gỡ quyền quản trị của mình' : null;
}

/** The same check as the sign-in form: an address it refuses could never sign in. */
export function importEmailProblem(email: string): string | null {
  return isEmail(email) ? null : 'Email không hợp lệ';
}

/** Excel files start with a zip (.xlsx) or OLE (.xls) signature; anything else is a CSV. */
function isExcelFile(buffer: Buffer): boolean {
  const head = buffer.subarray(0, 4).toString('hex');
  return head.startsWith('504b') || head === 'd0cf11e0';
}

/** Rows of the first sheet of an import file, or null when it has none or cannot be read. */
export function readImportRows(
  buffer: Buffer,
): Array<Record<string, unknown>> | null {
  let workbook: XLSX.WorkBook;
  try {
    // Left to guess, SheetJS loses every Vietnamese letter of a UTF-8 CSV.
    workbook = isExcelFile(buffer)
      ? XLSX.read(buffer, { type: 'buffer' })
      : XLSX.read(buffer.toString('utf8').replace(/^\uFEFF/, ''), {
          type: 'string',
        });
  } catch {
    return null;
  }
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  return sheet ? XLSX.utils.sheet_to_json(sheet) : null;
}
