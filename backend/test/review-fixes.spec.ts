import {
  attemptQuestions,
  canRevealAnswers,
  extraAttemptsTotal,
  hideAnswerResults,
} from '../src/modules/quizzes/quizzes.rules';
import {
  confirmProblem,
  videoDurationSeconds,
} from '../src/modules/progress/progress.rules';
import {
  decodeFileName,
  mp4DurationSeconds,
} from '../src/modules/media/media.rules';
import { practiceAccessProblem } from '../src/modules/assignments/assignments.rules';
import { waitlistPromotion } from '../src/modules/training-sessions/training-sessions.rules';

const question = (id: string, points: number, optionIds: string[] = []) => ({
  id,
  points,
  options: optionIds.map((optionId) => ({ id: optionId })),
});

describe('attemptQuestions', () => {
  const questions = [question('q1', 5, ['a', 'b']), question('q2', 5)];

  it('keeps the order and points the attempt started with', () => {
    const seen = attemptQuestions(questions, [
      { questionId: 'q2', optionIds: [], points: 10 },
      { questionId: 'q1', optionIds: ['b', 'a'], points: 2 },
    ]);
    expect(seen.map((q) => [q.id, q.points])).toEqual([
      ['q2', 10],
      ['q1', 2],
    ]);
    expect(seen[1].options.map((o) => o.id)).toEqual(['b', 'a']);
  });

  it('leaves out a question added after the attempt started', () => {
    const seen = attemptQuestions(questions, [
      { questionId: 'q1', optionIds: ['a', 'b'] },
    ]);
    expect(seen.map((q) => q.id)).toEqual(['q1']);
  });

  it('shows an option added later after the stored ones', () => {
    const [first] = attemptQuestions(
      [question('q1', 5, ['a', 'b', 'c'])],
      [{ questionId: 'q1', optionIds: ['b', 'a'] }],
    );
    expect(first.options.map((o) => o.id)).toEqual(['b', 'a', 'c']);
  });

  it('keeps everything when no order was stored', () => {
    expect(attemptQuestions(questions, null)).toEqual(questions);
  });
});

describe('canRevealAnswers', () => {
  const attempt = (status: string, extraAttemptsGranted = 0) => ({
    status,
    extraAttemptsGranted,
  });

  it('stays closed while another attempt is still open', () => {
    expect(
      canRevealAnswers(
        'AFTER_MAX_ATTEMPTS',
        'GRADED',
        [attempt('GRADED'), attempt('IN_PROGRESS')],
        2,
      ),
    ).toBe(false);
  });

  it('opens once every allowed attempt is used', () => {
    expect(
      canRevealAnswers(
        'AFTER_MAX_ATTEMPTS',
        'GRADED',
        [attempt('GRADED'), attempt('GRADED')],
        2,
      ),
    ).toBe(true);
  });

  it('counts an extra attempt granted on any earlier attempt', () => {
    expect(
      canRevealAnswers(
        'AFTER_MAX_ATTEMPTS',
        'GRADED',
        [attempt('GRADED', 1), attempt('GRADED')],
        2,
      ),
    ).toBe(false);
  });

  it('follows the other two policies', () => {
    const done = [attempt('GRADED')];
    expect(canRevealAnswers('AFTER_SUBMIT', 'GRADED', done, 3)).toBe(true);
    expect(canRevealAnswers('AFTER_SUBMIT', 'IN_PROGRESS', done, 3)).toBe(
      false,
    );
    expect(canRevealAnswers('NEVER', 'GRADED', done, 1)).toBe(false);
  });
});

describe('hideAnswerResults', () => {
  it('blanks right or wrong on choice questions and keeps essay marks', () => {
    const seen = hideAnswerResults(
      [
        { questionId: 'c', isCorrect: true, pointsAwarded: 5 },
        { questionId: 'e', isCorrect: true, pointsAwarded: 4 },
      ],
      [
        { id: 'c', type: 'SINGLE_CHOICE' },
        { id: 'e', type: 'ESSAY' },
      ],
    );
    expect(seen).toEqual([
      { questionId: 'c', isCorrect: null, pointsAwarded: null },
      { questionId: 'e', isCorrect: true, pointsAwarded: 4 },
    ]);
  });
});

describe('extraAttemptsTotal', () => {
  it('reads the largest grant across attempts', () => {
    expect(
      extraAttemptsTotal([
        { extraAttemptsGranted: 2 },
        { extraAttemptsGranted: 0 },
      ]),
    ).toBe(2);
    expect(extraAttemptsTotal([])).toBe(0);
  });
});

describe('video completion', () => {
  it('trusts the length the server read over the one the browser sends', () => {
    expect(videoDurationSeconds(600, 1, 15)).toBe(600);
    expect(videoDurationSeconds(null, 120, 15)).toBe(120);
    expect(videoDurationSeconds(null, undefined, 15)).toBe(900);
  });

  it('refuses a button press for an uploaded video only', () => {
    expect(
      confirmProblem({ type: 'VIDEO', mediaAssetId: 'm1' }),
    ).not.toBeNull();
    expect(confirmProblem({ type: 'VIDEO', mediaAssetId: null })).toBeNull();
    expect(confirmProblem({ type: 'PDF', mediaAssetId: 'm1' })).toBeNull();
  });
});

describe('decodeFileName', () => {
  it('reads a UTF-8 name that arrived as latin1', () => {
    const received = Buffer.from('Bài tập.pdf', 'utf8').toString('latin1');
    expect(decodeFileName(received)).toBe('Bài tập.pdf');
  });

  it('leaves other names alone', () => {
    expect(decodeFileName('report.pdf')).toBe('report.pdf');
    expect(decodeFileName('résumé.pdf')).toBe('résumé.pdf');
    expect(decodeFileName('Bài tập.pdf')).toBe('Bài tập.pdf');
  });
});

describe('mp4DurationSeconds', () => {
  const box = (type: string, body: Buffer) => {
    const head = Buffer.alloc(8);
    head.writeUInt32BE(body.length + 8, 0);
    head.write(type, 4, 'latin1');
    return Buffer.concat([head, body]);
  };
  const mvhd = (timescale: number, duration: number) => {
    const body = Buffer.alloc(100);
    body.writeUInt32BE(timescale, 12);
    body.writeUInt32BE(duration, 16);
    return box('mvhd', body);
  };

  it('reads the length from the movie header, wherever it sits', () => {
    const file = Buffer.concat([
      box('ftyp', Buffer.from('isom')),
      box('mdat', Buffer.alloc(32)),
      box('moov', mvhd(1000, 90_500)),
    ]);
    expect(mp4DurationSeconds(file)).toBe(91);
  });

  it('gives up on anything it cannot read', () => {
    expect(mp4DurationSeconds(Buffer.from('not a video'))).toBeNull();
    expect(mp4DurationSeconds(box('moov', mvhd(1000, 0)))).toBeNull();
    expect(mp4DurationSeconds(Buffer.alloc(0))).toBeNull();
  });
});

describe('waitlistPromotion', () => {
  it('confirms into free seats when no approval is needed', () => {
    expect(
      waitlistPromotion({ capacity: 3, confirmed: 1, pending: 0 }, false),
    ).toEqual({ count: 2, status: 'CONFIRMED' });
  });

  it('queues for approval, without queueing more than the free seats', () => {
    expect(
      waitlistPromotion({ capacity: 3, confirmed: 1, pending: 1 }, true),
    ).toEqual({ count: 1, status: 'PENDING' });
    expect(
      waitlistPromotion({ capacity: 2, confirmed: 2, pending: 1 }, true),
    ).toEqual({ count: 0, status: 'PENDING' });
  });
});

describe('practiceAccessProblem', () => {
  const module = (
    status: string,
    isMandatory: boolean,
    isArchived = false,
  ) => ({
    isArchived,
    course: { status, isMandatory },
  });

  it('takes work for an optional course without an assignment', () => {
    expect(practiceAccessProblem(module('PUBLISHED', false), false)).toBeNull();
    expect(practiceAccessProblem(module('PUBLISHED', true), true)).toBeNull();
  });

  it('refuses what the course page does not offer', () => {
    expect(
      practiceAccessProblem(module('PUBLISHED', true), false),
    ).not.toBeNull();
    expect(
      practiceAccessProblem(module('ARCHIVED', false), true),
    ).not.toBeNull();
    expect(
      practiceAccessProblem(module('PUBLISHED', false, true), true),
    ).not.toBeNull();
  });
});
