import { describeRequest } from '../src/common/request-log';

const request = {
  method: 'GET',
  url: '/api/courses',
  status: 200,
  ms: 12.4,
};

describe('describeRequest', () => {
  it('writes method, path, status and time on one line', () => {
    expect(describeRequest(request)).toEqual({
      level: 'log',
      text: 'GET /api/courses 200 12ms',
    });
  });

  it('names the signed-in account', () => {
    expect(describeRequest({ ...request, userId: 'u1' })?.text).toBe(
      'GET /api/courses 200 12ms user=u1',
    );
  });

  it('leaves out the query, which can hold file signatures and emails', () => {
    const url = '/api/media/m1/stream?exp=1&sig=secret';
    expect(describeRequest({ ...request, url })?.text).toBe(
      'GET /api/media/m1/stream 200 12ms',
    );
  });

  it('raises the level for refused and failed requests', () => {
    expect(describeRequest({ ...request, status: 404 })?.level).toBe('warn');
    expect(describeRequest({ ...request, status: 500 })?.level).toBe('error');
  });

  it('says so when the client left before the answer', () => {
    expect(describeRequest({ ...request, status: null })).toEqual({
      level: 'log',
      text: 'GET /api/courses aborted 12ms',
    });
  });

  it('skips a video heartbeat unless it was refused', () => {
    const beat = {
      ...request,
      method: 'POST',
      url: '/api/progress/lessons/l1/video',
    };
    expect(describeRequest({ ...beat, status: 201 })).toBeNull();
    expect(describeRequest({ ...beat, status: 403 })?.level).toBe('warn');
  });
});
