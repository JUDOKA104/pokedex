import { REPOSITORY, type LegalDocument } from './legal'

export const noticeEn: LegalDocument = {
  title: 'Legal notice',
  intro: 'The Pokédex is a training project, with no commercial purpose.',
  updated: 'Updated on 16 December 2026',
  sections: [
    {
      id: 'publisher',
      title: 'Publisher',
      body: [
        'This site is a student project, made during the “JavaScript, PHP, Git and Docker revision” course of IPSSI, in December 2026.',
        'Its code is public. For any question or request, open an issue on the GitHub repository of the project.',
      ],
      links: [{ label: 'The GitHub repository of the project', href: REPOSITORY }],
    },
    {
      id: 'hosting',
      title: 'Hosting',
      body: [
        'The project ships as a Docker image: it is hosted by the person or organisation who deploys it, and during its development on the computer of its author. No commercial host is used so far.',
      ],
    },
    {
      id: 'property',
      title: 'Intellectual property',
      body: [
        'Pokémon and related names are trademarks of Nintendo, Game Freak and The Pokémon Company. This independent project is neither endorsed nor supported by these companies.',
        'The data and images come from PokéAPI and Pokémon Showdown. The code of the project is released under the MIT licence, and its logo was drawn for it. The Inter and Sora fonts are under the SIL Open Font licence. The starting mock-up, given by the course, is by Ricardo Schiniegoski (CC BY 4.0 licence).',
      ],
      links: [
        { label: 'PokéAPI', href: 'https://pokeapi.co' },
        { label: 'Pokémon Showdown', href: 'https://pokemonshowdown.com' },
      ],
    },
    {
      id: 'liability',
      title: 'Liability',
      body: [
        'The information of the Pokédex is given for reference, with no guarantee of accuracy. Links to other sites do not commit this project.',
      ],
    },
  ],
}

export const privacyEn: LegalDocument = {
  title: 'Privacy',
  intro:
    'The site keeps as little as it can. Nothing is sold, nothing serves advertising: no audience measurement, no advertising cookie.',
  updated: 'Updated on 16 December 2026',
  sections: [
    {
      id: 'guest',
      title: 'Without an account',
      body: [
        'Nothing identifies you. Your settings stay in your browser (its local storage) and are not sent to the server:',
      ],
      list: [
        'the language of the interface;',
        'how the list shows (Shiny, animated, forms, one page or by pages) and the view of the Pokémon page;',
        'the team made without an account, saved in your account if you sign in.',
      ],
    },
    {
      id: 'account',
      title: 'With an account',
      body: [
        'The server keeps your email address, a hash of your password (Argon2id: the password itself is never stored), your language, the date the account was created, and your teams with their name and, if you share them, their link.',
        'This data serves to sign you in and to find your teams, nothing else. Its legal basis is the service you ask for by creating an account. No message is ever sent to your address.',
      ],
    },
    {
      id: 'cookies',
      title: 'Cookies',
      body: [
        'Two technical cookies, set only when you sign in. They are HttpOnly: no script of the page can read them. Needed for the service, they require no consent.',
      ],
      list: [
        'pokedex_session: the session, which ends after a week without a visit;',
        'pokedex_remember: only if you tick “Stay signed in for 30 days”.',
      ],
    },
    {
      id: 'third-parties',
      title: 'Third-party services',
      body: [
        'When you sign up or change your password, the server checks that the password is not in a known data breach, with Have I Been Pwned. Only the first 5 characters of its SHA-1 hash are sent: neither the password nor your email.',
        'Until an image has been copied to the server of the site, your browser loads it from GitHub (raw.githubusercontent.com), which then receives your IP address.',
      ],
    },
    {
      id: 'security',
      title: 'Security and logs',
      body: [
        'To block abuse, the server counts attempts: sign-ups by IP address for an hour, sign-ins and wrong passwords for a quarter of an hour. These counters erase themselves.',
        'The web server keeps a technical log of requests (IP address, page asked, date), kept by the host.',
      ],
    },
    {
      id: 'retention',
      title: 'Retention',
      body: [
        'The account is kept until you delete it. Deleting it erases the account and its teams at once, and their share links stop working.',
      ],
    },
    {
      id: 'rights',
      title: 'Your rights',
      body: [
        'From the My account page, you can download your data (rights of access and portability), change your email (rectification) and delete your account (erasure). For any other request, open an issue on the GitHub repository of the project. You can also lodge a complaint with the CNIL, the French data protection authority.',
      ],
      links: [
        { label: 'My account', href: '/account' },
        { label: 'The GitHub repository of the project', href: REPOSITORY },
        { label: 'CNIL', href: 'https://www.cnil.fr' },
      ],
    },
  ],
}
