<?php

declare(strict_types=1);

namespace App\Repository;

use App\Entity\Species;
use Doctrine\Bundle\DoctrineBundle\Repository\ServiceEntityRepository;
use Doctrine\Persistence\ManagerRegistry;

/**
 * @extends ServiceEntityRepository<Species>
 */
final class SpeciesRepository extends ServiceEntityRepository
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, Species::class);
    }

    /** True before the first import: not a single species. */
    public function isEmpty(): bool
    {
        return null === $this->createQueryBuilder('species')->select('species.id')->setMaxResults(1)->getQuery()->getOneOrNullResult();
    }
}
