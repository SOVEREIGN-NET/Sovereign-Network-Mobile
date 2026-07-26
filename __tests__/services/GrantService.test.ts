import {
  buildGrantExerciseMessage,
  GRANT_SESSION_BINDING_HEADER,
} from '../../src/types/grants';

describe('grant exercise message', () => {
  it('matches server format exactly', () => {
    const msg = buildGrantExerciseMessage(
      'g-1',
      'did:zhtp:abc',
      'bind-xyz',
      1710000000,
    );
    expect(msg).toBe(
      'zhtp-grant-exercise|v1|g-1|did:zhtp:abc|bind-xyz|1710000000',
    );
  });

  it('uses stable binding header name', () => {
    expect(GRANT_SESSION_BINDING_HEADER).toBe('X-Grant-Session-Binding');
  });
});
