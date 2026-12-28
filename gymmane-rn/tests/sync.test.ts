import { MemoryBlobStorage } from '../src/platform/blob';
import { store } from '../src/state/store';
import { buildCloudPushPayload } from '../src/services/sync';
import { LoggedSession, Profile, ProgressEntry } from '../src/models';

describe('cloud sync payload and merge rules', () => {
  beforeEach(async () => {
    await store.getState().init(new MemoryBlobStorage(null));
  });

  test('buildCloudPushPayload strips profile.photo and profile.banner and excludes shots/moments/live', () => {
    store.getState().updateProfile({
      name: 'Alex',
      photo: 'data:image/jpeg;base64,FAKE_PHOTO',
      banner: 'data:image/jpeg;base64,FAKE_BANNER',
    });

    const data = store.getState().data!;
    data.collections.shots.push(
      new ProgressEntry('shot-1', new Date('2026-11-01T10:00:00Z'), { front: 'local/shot.jpg' }),
    );

    const payload = buildCloudPushPayload();
    expect(payload).not.toBeNull();
    expect(payload!.profile).toBeDefined();
    expect(payload!.profile!.photo).toBeUndefined();
    expect(payload!.profile!.banner).toBeUndefined();
    expect((payload as Record<string, unknown>).shots).toBeUndefined();
    expect((payload as Record<string, unknown>).moments).toBeUndefined();
    expect((payload as Record<string, unknown>).live).toBeUndefined();
  });

  test('applyCloudSync merges cloud sessions while preserving local photo, banner, and shots', () => {
    store.getState().updateProfile({
      name: 'Local Name',
      photo: 'data:image/jpeg;base64,KEEP_ME',
      banner: 'data:image/jpeg;base64,KEEP_BANNER',
    });
    const data = store.getState().data!;
    data.collections.shots.push(
      new ProgressEntry('shot-1', new Date('2026-11-01T10:00:00Z'), { front: 'local/shot.jpg' }),
    );

    store.getState().applyCloudSync(
      {
        profile: new Profile('Cloud Name', 'male', 30, 180, 80).toJson(),
        sessions: [
          new LoggedSession(new Date('2026-11-20T10:00:00Z'), 1800, [], null, 'Cloud workout').toJson(),
        ],
      },
      'Cloud Fallback',
    );

    const updated = store.getState().data!;
    expect(updated.collections.profile.photo).toBe('data:image/jpeg;base64,KEEP_ME');
    expect(updated.collections.profile.banner).toBe('data:image/jpeg;base64,KEEP_BANNER');
    expect(updated.collections.shots).toHaveLength(1);
    expect(updated.collections.sessions).toHaveLength(1);
    expect(updated.collections.sessions[0]?.name).toBe('Cloud workout');
  });
});
