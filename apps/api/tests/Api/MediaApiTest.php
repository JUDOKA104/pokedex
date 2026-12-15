<?php

declare(strict_types=1);

namespace App\Tests\Api;

use Doctrine\DBAL\Connection;
use Symfony\Bundle\FrameworkBundle\Console\Application;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Tester\CommandTester;

/**
 * The media pipeline lists its sources with media:sources, then records what it made with media:register:
 * the API serves those files instead of the images of PokéAPI.
 */
final class MediaApiTest extends ApiTestCase
{
    private const string ARTWORK = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/3.png';
    private const string CRY = 'https://raw.githubusercontent.com/PokeAPI/cries/main/cries/pokemon/latest/3.ogg';

    protected function setUp(): void
    {
        parent::setUp();
        $this->importPokedex();
    }

    public function testListsEachSourceOnceWithItsKindAndName(): void
    {
        $command = $this->command('media:sources');
        $command->execute([]);

        $sources = self::decode($command->getDisplay());
        $urls = self::strings(self::pluck($sources, 'url'));
        self::assertSame(array_values(array_unique($urls)), $urls);
        self::assertContains(['url' => self::ARTWORK, 'kind' => 'artwork', 'name' => 'venusaur-artwork'], $sources);
        self::assertContains(['url' => self::CRY, 'kind' => 'cry', 'name' => 'venusaur-cry'], $sources);
        self::assertContains('type-grass', self::pluck($sources, 'name'));
        $kinds = array_values(array_unique(self::strings(self::pluck($sources, 'kind'))));
        sort($kinds);
        self::assertSame(['animated', 'artwork', 'cry', 'sprite'], $kinds);
    }

    public function testServesTheRecordedFilesAndTheSourcesOfTheOthers(): void
    {
        $this->recordMedia([
            self::file(self::ARTWORK, 'thumb', '/media/venusaur-artwork.thumb.0123456789.avif', 256),
            self::file(self::ARTWORK, 'full', '/media/venusaur-artwork.full.0123456789.avif', 475),
            self::file(self::CRY, 'full', '/media/venusaur-cry.full.0123456789.mp3'),
        ]);

        $venusaur = $this->request('GET', '/api/fr/pokemon/3');
        self::assertSame(['src' => '/media/venusaur-artwork.full.0123456789.avif', 'width' => 475, 'height' => 475], self::at($venusaur, 'sprites', 'artwork'));
        self::assertSame('/media/venusaur-cry.full.0123456789.mp3', self::at($venusaur, 'cries', 'latest'));
        self::assertSame('/media/venusaur-artwork.thumb.0123456789.avif', self::at($venusaur, 'forms', 0, 'sprite'));
        // Not processed yet: the source, without size.
        $shiny = self::at($venusaur, 'sprites', 'artworkShiny');
        $source = self::at($shiny, 'src');
        self::assertIsString($source);
        self::assertStringStartsWith('https://raw.githubusercontent.com/', $source);
        self::assertNull(self::at($shiny, 'width'));

        $index = self::at($this->request('GET', '/api/pokedex'), 'pokemon', 2);
        self::assertSame('/media/venusaur-artwork.thumb.0123456789.avif', self::at($index, 'sprite'));
        self::assertSame(
            ['https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/showdown/3.gif', 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/showdown/shiny/3.gif'],
            [self::at($index, 'animated'), self::at($index, 'animatedShiny')],
        );
    }

    public function testANewManifestReplacesThePreviousOneAndChangesTheVersionOnlyIfItDiffers(): void
    {
        $artwork = self::file(self::ARTWORK, 'full', '/media/venusaur-artwork.full.0123456789.avif', 475);
        $this->recordMedia([$artwork, self::file(self::CRY, 'full', '/media/venusaur-cry.full.0123456789.ogg')]);
        $connection = $this->client->getContainer()->get(Connection::class);
        $connection->executeStatement("UPDATE dataset SET updated_at = '2000-01-01'");

        self::assertStringContainsString('already recorded', $this->recordMedia([$artwork, self::file(self::CRY, 'full', '/media/venusaur-cry.full.0123456789.ogg')]));
        self::assertTrue($connection->fetchOne("SELECT updated_at < '2001-01-01' FROM dataset"));

        $this->recordMedia([$artwork]);
        self::assertSame(['/media/venusaur-artwork.full.0123456789.avif'], $connection->fetchFirstColumn('SELECT path FROM media_file'));
        self::assertFalse($connection->fetchOne("SELECT updated_at < '2001-01-01' FROM dataset"));
    }

    public function testRefusesAManifestThatIsNotOneOfThePipeline(): void
    {
        foreach ([
            '{"files": [{"source": "https://raw.githubusercontent.com/a.png", "variant": "full", "path": "/etc/passwd"}]}',
            '{"files": [{"source": "javascript:alert(1)", "variant": "full", "path": "/media/a.avif"}]}',
            '{"files": [{"source": "https://raw.githubusercontent.com/a.png", "variant": "huge", "path": "/media/a.avif"}]}',
            '{"files": {}}',
            'not json',
        ] as $manifest) {
            $command = $this->command('media:register');

            self::assertSame(Command::FAILURE, $command->execute(['manifest' => $this->manifestFile($manifest)]), $manifest);
            self::assertStringContainsString('The manifest is not valid', $command->getDisplay());
        }
        self::assertSame(0, $this->client->getContainer()->get(Connection::class)->fetchOne('SELECT count(*) FROM media_file'));
    }

    /**
     * @param list<array<string, int|string|null>> $files
     *
     * @return string what the command said
     */
    private function recordMedia(array $files): string
    {
        $command = $this->command('media:register');
        $command->execute(['manifest' => $this->manifestFile(json_encode(['files' => $files], \JSON_THROW_ON_ERROR))]);
        $command->assertCommandIsSuccessful();

        return $command->getDisplay();
    }

    private function manifestFile(string $content): string
    {
        $file = tempnam(sys_get_temp_dir(), 'manifest');
        self::assertIsString($file);
        file_put_contents($file, $content);

        return $file;
    }

    private function command(string $name): CommandTester
    {
        return new CommandTester(new Application($this->client->getKernel())->find($name));
    }

    /**
     * @return array<string, int|string|null>
     */
    private static function file(string $source, string $variant, string $path, ?int $size = null): array
    {
        return ['source' => $source, 'variant' => $variant, 'path' => $path, 'width' => $size, 'height' => $size];
    }

    /**
     * @param list<mixed> $values
     *
     * @return list<string>
     */
    private static function strings(array $values): array
    {
        return array_map(static function (mixed $value): string {
            self::assertIsString($value);

            return $value;
        }, $values);
    }
}
