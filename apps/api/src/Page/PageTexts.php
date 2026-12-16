<?php

declare(strict_types=1);

namespace App\Page;

use App\Enum\Locale;

/**
 * The titles and descriptions of the pages, as the web app shows them (apps/web/src/shared/i18n/messages).
 */
final class PageTexts
{
    /** @var array<string, array{fr: string, en: string}> */
    public const array TITLES = [
        '' => ['fr' => 'Pokédex', 'en' => 'Pokédex'],
        'team' => ['fr' => 'Mon équipe', 'en' => 'My team'],
        'team/shared' => ['fr' => 'Équipe partagée', 'en' => 'Shared team'],
        'login' => ['fr' => 'Connexion', 'en' => 'Sign in'],
        'register' => ['fr' => 'Créer un compte', 'en' => 'Create an account'],
        'account' => ['fr' => 'Mon compte', 'en' => 'My account'],
        'compare' => ['fr' => 'Comparer des Pokémon', 'en' => 'Compare Pokémon'],
        'encounter' => ['fr' => 'Rencontres', 'en' => 'Encounters'],
        'encounter/wild' => ['fr' => 'Pokémon sauvage', 'en' => 'Wild Pokémon'],
        'encounter/duel' => ['fr' => 'Duel d’équipes', 'en' => 'Team duel'],
        'encounter/meet' => ['fr' => 'Rencontre de dresseurs', 'en' => 'Trainer meeting'],
        'legal' => ['fr' => 'Mentions légales', 'en' => 'Legal notice'],
        'privacy' => ['fr' => 'Confidentialité', 'en' => 'Privacy'],
        'not-found' => ['fr' => 'Page introuvable', 'en' => 'Page not found'],
    ];

    /** @var array{fr: string, en: string} */
    public const array DESCRIPTION = [
        'fr' => 'Le Pokédex national : 1 025 espèces et leurs formes, sprites animés et Shiny, statistiques, évolutions, capacités, et votre équipe.',
        'en' => 'The National Pokédex: 1,025 species and their forms, animated and Shiny sprites, stats, evolutions, moves, and your team.',
    ];

    /** @var array{fr: string, en: string} */
    public const array NUMBER = ['fr' => 'N° %04d', 'en' => 'No. %04d'];

    /** The title of a page: its name, then the site's. */
    public static function title(string $page, Locale $locale): string
    {
        $name = self::TITLES[$page][$locale->value];

        return '' === $page ? $name : $name.' · Pokédex';
    }

    public static function description(Locale $locale): string
    {
        return self::DESCRIPTION[$locale->value];
    }
}
