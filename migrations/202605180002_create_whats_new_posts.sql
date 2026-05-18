CREATE TABLE IF NOT EXISTS `whats_new_posts` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `slug` varchar(160) NOT NULL,
  `title` varchar(255) NOT NULL,
  `category` varchar(64) NOT NULL DEFAULT 'Blog',
  `author` varchar(64) NOT NULL DEFAULT 'Club Penguin Team',
  `dateLabel` varchar(64) NOT NULL,
  `publishedAt` date NOT NULL,
  `thumbnail` varchar(255) NOT NULL,
  `image` varchar(255) DEFAULT NULL,
  `avatar` varchar(255) DEFAULT NULL,
  `excerpt` varchar(500) DEFAULT NULL,
  `body` json NOT NULL,
  `visible` tinyint(1) NOT NULL DEFAULT 1,
  `createdAt` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `whats_new_posts_slug` (`slug`),
  KEY `whats_new_posts_visible_published` (`visible`, `publishedAt`, `id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT INTO `whats_new_posts`
  (`id`, `slug`, `title`, `category`, `author`, `dateLabel`, `publishedAt`, `thumbnail`, `image`, `avatar`, `excerpt`, `body`, `visible`)
VALUES
  (
    1,
    'puffle-spotlight-bwock-bok-bocka',
    'Puffle Spotlight: Bwock Bok a Bocka!',
    'Blog',
    'ySnock',
    'March 24, 2016',
    '2016-03-24',
    '/whats-new/assets/images/chicken-puffle-thumb.jpg',
    '/whats-new/assets/images/chicken-puffle-feature.jpg',
    '',
    'We''ve received our first e-mail from a chicken puffle!',
    JSON_ARRAY(
      'Hi penguins,',
      'We''ve received our first e-mail from a chicken puffle! Who knew they were so tech savvy.',
      'Cluck, bok bok ka-bok! Bawk bok pwok bawk, cluck ka-bok, cluck cluck cluck!',
      'Okay, does anyone know what was said? Maybe give me your ideas and we can figure this out together.',
      '-Club Penguin Team'
    ),
    1
  ),
  (
    2,
    'puffle-party-2016-ph-meet-times-part-2',
    'Puffle Party 2016: PH Meet-Up Times (Part 2)',
    'Blog',
    'ySnock',
    'March 23, 2016',
    '2016-03-23',
    '/whats-new/assets/images/ph-meetup-part-2.jpg',
    '/whats-new/assets/images/ph-meetup-part-2.jpg',
    '',
    'Placeholder body ready for the database version of this post.',
    JSON_ARRAY(
      'This post is ready to be filled from the database.',
      'The template supports the original title, author, category, image, body, and date.'
    ),
    1
  ),
  (
    3,
    'puffle-spotlight-spec-hops-reporting-for-duty',
    'Puffle Spotlight: Spec Hops, Reporting for Duty',
    'Blog',
    'ySnock',
    'March 22, 2016',
    '2016-03-22',
    '/whats-new/assets/images/spec-hops-reporting-duty.jpg',
    '/whats-new/assets/images/spec-hops-reporting-duty.jpg',
    '',
    'Placeholder body ready for the database version of this post.',
    JSON_ARRAY(
      'This post is ready to be filled from the database.',
      'The current JSON shape mirrors what the future posts table/API should return.'
    ),
    1
  ),
  (
    4,
    'penguin-week-reeci-peeci',
    'Penguin of the Week: Reeci Peeci',
    'Blog',
    'ySnock',
    'March 21, 2016',
    '2016-03-21',
    '/whats-new/assets/images/penguin-week-reeci-peeci.jpg',
    '/whats-new/assets/images/penguin-week-reeci-peeci.jpg',
    '',
    'Placeholder body ready for the database version of this post.',
    JSON_ARRAY(
      'This placeholder can become a Penguin of the Week post later.',
      'No template changes should be needed once real database content is wired in.'
    ),
    1
  ),
  (
    5,
    'you-decide-whats-name',
    'YOU DECIDE: What''s in a Name?',
    'Blog',
    'ySnock',
    'March 18, 2016',
    '2016-03-18',
    '/whats-new/assets/images/you-decide-whats-name.jpg',
    '/whats-new/assets/images/you-decide-whats-name.jpg',
    '',
    'Placeholder body ready for future voting and community updates.',
    JSON_ARRAY(
      'This post is reserved for future interactive news content.',
      'It can be backed by the database once posts and filters are wired server-side.'
    ),
    1
  ),
  (
    6,
    'puffle-spotlight-good-hare-day',
    'Puffle Spotlight: A Good Hare Day!',
    'Blog',
    'ySnock',
    'March 18, 2016',
    '2016-03-18',
    '/whats-new/assets/images/good-hare-day.jpg',
    '/whats-new/assets/images/good-hare-day.jpg',
    '',
    'Placeholder body ready for the database version of this post.',
    JSON_ARRAY(
      'This post is ready to be filled from the database.',
      'The What''s New layout will render whatever body paragraphs the API returns.'
    ),
    1
  ),
  (
    7,
    'puffle-spotlight-out-blue',
    'Puffle Spotlight: Out of the Blue',
    'Blog',
    'ySnock',
    'March 17, 2016',
    '2016-03-17',
    '/whats-new/assets/images/out-of-the-blue.jpg',
    '/whats-new/assets/images/out-of-the-blue.jpg',
    '',
    'Placeholder body ready for the database version of this post.',
    JSON_ARRAY(
      'This post is ready to be filled from the database.',
      'Category and author filters can use the same payload without changing the HTML.'
    ),
    1
  ),
  (
    8,
    'get-your-green-mod-meet',
    'Get Your Green On! (Mod Meet-Up)',
    'Blog',
    'ySnock',
    'March 17, 2016',
    '2016-03-17',
    '/whats-new/assets/images/green-mod-meetup.jpg',
    '/whats-new/assets/images/green-mod-meetup.jpg',
    '',
    'Placeholder body ready for the database version of this post.',
    JSON_ARRAY(
      'This post is ready to be filled from the database.',
      'The local JSON is only the development fallback.'
    ),
    1
  ),
  (
    9,
    'puffle-party-2016-ph-meet-times-part-1',
    'Puffle Party 2016: PH Meet-Up Times (Part 1)',
    'Blog',
    'ySnock',
    'March 16, 2016',
    '2016-03-16',
    '/whats-new/assets/images/ph-meetup-part-1.jpg',
    '/whats-new/assets/images/ph-meetup-part-1.jpg',
    '',
    'Placeholder body ready for the database version of this post.',
    JSON_ARRAY(
      'This post is ready to be filled from the database.',
      'The same post page route will work for every slug.'
    ),
    1
  ),
  (
    10,
    'puffle-spotlight-green-not-envy',
    'Puffle Spotlight: Green, But Not With Envy',
    'Blog',
    'ySnock',
    'March 16, 2016',
    '2016-03-16',
    '/whats-new/assets/images/green-not-envy.jpg',
    '/whats-new/assets/images/green-not-envy.jpg',
    '',
    'Placeholder body ready for the database version of this post.',
    JSON_ARRAY(
      'This post is ready to be filled from the database.',
      'Once the API exists, this fallback can be removed or kept for offline development.'
    ),
    1
  )
ON DUPLICATE KEY UPDATE
  `title` = VALUES(`title`),
  `category` = VALUES(`category`),
  `author` = VALUES(`author`),
  `dateLabel` = VALUES(`dateLabel`),
  `publishedAt` = VALUES(`publishedAt`),
  `thumbnail` = VALUES(`thumbnail`),
  `image` = VALUES(`image`),
  `avatar` = VALUES(`avatar`),
  `excerpt` = VALUES(`excerpt`),
  `body` = VALUES(`body`),
  `visible` = VALUES(`visible`);
