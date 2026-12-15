import { REPOSITORY, type LegalDocument } from './legal'

export const noticeFr: LegalDocument = {
  title: 'Mentions légales',
  intro: 'Le Pokédex est un projet de formation, sans but commercial.',
  updated: 'Mis à jour le 16 décembre 2026',
  sections: [
    {
      id: 'publisher',
      title: 'Éditeur',
      body: [
        'Ce site est un projet étudiant, réalisé pendant la formation « Révisions JavaScript, PHP, Git et Docker » de l’IPSSI, en décembre 2026.',
        'Son code est public. Pour toute question ou demande, ouvrez une issue sur le dépôt GitHub du projet.',
      ],
      links: [{ label: 'Le dépôt GitHub du projet', href: REPOSITORY }],
    },
    {
      id: 'hosting',
      title: 'Hébergement',
      body: [
        'Le projet est livré sous forme d’image Docker : il est hébergé par la personne ou l’organisation qui la déploie, et pendant son développement sur l’ordinateur de son auteur. Aucun hébergeur commercial n’est utilisé à ce jour.',
      ],
    },
    {
      id: 'property',
      title: 'Propriété intellectuelle',
      body: [
        'Pokémon et les noms associés sont des marques de Nintendo, Game Freak et The Pokémon Company. Ce projet indépendant n’est ni approuvé ni soutenu par ces sociétés.',
        'Les données et les images viennent de PokéAPI et de Pokémon Showdown. Le code du projet est publié sous licence MIT, et son logo a été dessiné pour lui. Les polices Inter et Sora sont sous licence SIL Open Font. La maquette de départ, fournie par la formation, est de Ricardo Schiniegoski (licence CC BY 4.0).',
      ],
      links: [
        { label: 'PokéAPI', href: 'https://pokeapi.co' },
        { label: 'Pokémon Showdown', href: 'https://pokemonshowdown.com' },
      ],
    },
    {
      id: 'liability',
      title: 'Responsabilité',
      body: [
        'Les informations du Pokédex sont données à titre indicatif, sans garantie d’exactitude. Les liens vers d’autres sites n’engagent pas ce projet.',
      ],
    },
  ],
}

export const privacyFr: LegalDocument = {
  title: 'Confidentialité',
  intro:
    'Le site garde le moins possible. Rien n’est vendu, rien ne sert à la publicité : aucune mesure d’audience, aucun cookie publicitaire.',
  updated: 'Mise à jour le 16 décembre 2026',
  sections: [
    {
      id: 'guest',
      title: 'Sans compte',
      body: [
        'Rien ne vous identifie. Vos réglages restent dans votre navigateur (son stockage local) et ne sont pas envoyés au serveur :',
      ],
      list: [
        'la langue de l’interface ;',
        'l’affichage de la liste (Shiny, animés, formes, une page ou par pages) et la vue de la fiche ;',
        'l’équipe composée sans compte, enregistrée dans votre compte si vous vous connectez.',
      ],
    },
    {
      id: 'account',
      title: 'Avec un compte',
      body: [
        'Le serveur conserve votre adresse email, une empreinte de votre mot de passe (Argon2id : le mot de passe lui-même n’est jamais stocké), votre langue, la date de création du compte, et vos équipes avec leur nom et, si vous les partagez, leur lien.',
        'Ces données servent à vous connecter et à retrouver vos équipes, rien d’autre. Leur base légale est le service que vous demandez en créant un compte. Aucun message n’est envoyé à votre adresse.',
      ],
    },
    {
      id: 'cookies',
      title: 'Cookies',
      body: [
        'Deux cookies techniques, posés seulement quand vous vous connectez. Ils sont HttpOnly : aucun script de la page ne peut les lire. Indispensables au service, ils ne demandent pas de consentement.',
      ],
      list: [
        'pokedex_session : la session, qui prend fin après une semaine sans visite ;',
        'pokedex_remember : seulement si vous cochez « Rester connecté 30 jours », pour 30 jours.',
      ],
    },
    {
      id: 'third-parties',
      title: 'Services tiers',
      body: [
        'À l’inscription et au changement de mot de passe, le serveur vérifie que le mot de passe ne figure pas dans une fuite connue, avec Have I Been Pwned. Seuls les 5 premiers caractères de son empreinte SHA-1 sont envoyés : ni le mot de passe, ni votre email.',
        'Tant qu’une image n’a pas été copiée sur le serveur du site, votre navigateur la charge depuis GitHub (raw.githubusercontent.com), qui reçoit alors votre adresse IP.',
      ],
    },
    {
      id: 'security',
      title: 'Sécurité et journaux',
      body: [
        'Pour bloquer les abus, le serveur compte les tentatives : inscriptions par adresse IP pendant une heure, connexions et mots de passe faux pendant un quart d’heure. Ces compteurs s’effacent d’eux-mêmes.',
        'Le serveur web tient un journal technique des requêtes (adresse IP, page demandée, date), gardé par l’hébergeur.',
      ],
    },
    {
      id: 'retention',
      title: 'Durée de conservation',
      body: [
        'Le compte est conservé tant que vous ne le supprimez pas. Sa suppression efface aussitôt le compte et ses équipes, dont les liens de partage cessent de fonctionner.',
      ],
    },
    {
      id: 'rights',
      title: 'Vos droits',
      body: [
        'Depuis la page Mon compte, vous pouvez télécharger vos données (droits d’accès et de portabilité), changer votre email (rectification) et supprimer votre compte (effacement). Pour toute autre demande, ouvrez une issue sur le dépôt GitHub du projet. Vous pouvez aussi adresser une réclamation à la CNIL.',
      ],
      links: [
        { label: 'Mon compte', href: '/account' },
        { label: 'Le dépôt GitHub du projet', href: REPOSITORY },
        { label: 'CNIL', href: 'https://www.cnil.fr' },
      ],
    },
  ],
}
