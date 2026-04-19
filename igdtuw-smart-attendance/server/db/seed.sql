-- Demo credentials for both users: password123
INSERT INTO users (email, password_hash)
VALUES
  ('teacher1@igdtuw.ac.in', '$2a$10$gwJ.kHDvEgkiQ66JhCy4Ke.bbmBXRVm1LprQhu56UkfWluFdMH6Hi'),
  ('student1@igdtuw.ac.in', '$2a$10$gwJ.kHDvEgkiQ66JhCy4Ke.bbmBXRVm1LprQhu56UkfWluFdMH6Hi')
ON CONFLICT (email) DO NOTHING;

INSERT INTO teachers (user_id)
SELECT id FROM users WHERE email = 'teacher1@igdtuw.ac.in'
ON CONFLICT (user_id) DO NOTHING;

INSERT INTO students (user_id)
SELECT id FROM users WHERE email = 'student1@igdtuw.ac.in'
ON CONFLICT (user_id) DO NOTHING;
