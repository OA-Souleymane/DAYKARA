import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error('DATABASE_URL est introuvable.');
}

const adapter = new PrismaPg({
  connectionString,
});

const prisma = new PrismaClient({ adapter });

const categories = [
  {
    name: 'Informatique',
    slug: 'informatique',
    description: 'Ordinateurs, imprimantes et accessoires informatiques.',
    icon: 'Monitor',
    color: '#2563EB',
  },
  {
    name: 'Téléphonie',
    slug: 'telephonie',
    description: 'Téléphones, tablettes et accessoires.',
    icon: 'Smartphone',
    color: '#7C3AED',
  },
  {
    name: 'Quincaillerie',
    slug: 'quincaillerie',
    description: 'Outillage et équipements professionnels.',
    icon: 'Wrench',
    color: '#EA580C',
  },
  {
    name: 'Électricité',
    slug: 'electricite',
    description: 'Câbles, prises et équipements électriques.',
    icon: 'Zap',
    color: '#CA8A04',
  },
  {
    name: 'Construction',
    slug: 'construction',
    description: 'Matériaux de construction et équipements de chantier.',
    icon: 'Construction',
    color: '#EA580C',
  },
  {
    name: 'Plomberie',
    slug: 'plomberie',
    description: 'Tuyaux, robinets et équipements sanitaires.',
    icon: 'Droplets',
    color: '#0891B2',
  },
  {
    name: 'Automobile',
    slug: 'automobile',
    description: 'Pièces détachées et accessoires automobiles.',
    icon: 'Car',
    color: '#475569',
  },
  {
    name: 'Peinture',
    slug: 'peinture',
    description: 'Peintures, vernis et accessoires.',
    icon: 'PaintRoller',
    color: '#DB2777',
  },
  {
    name: 'Agriculture',
    slug: 'agriculture',
    description: 'Matériel agricole, semences et équipements.',
    icon: 'Tractor',
    color: '#16A34A',
  },
  {
    name: 'Restauration',
    slug: 'restauration',
    description: 'Produits alimentaires et matériel de restauration.',
    icon: 'Utensils',
    color: '#DC2626',
  },
  {
    name: 'Textile',
    slug: 'textile',
    description: 'Tissus, vêtements et matériel de couture.',
    icon: 'Shirt',
    color: '#7C3AED',
  },
  {
    name: 'Mobilier',
    slug: 'mobilier',
    description: 'Meubles et équipements de bureau.',
    icon: 'Armchair',
    color: '#92400E',
  },
  {
    name: 'Audiovisuel',
    slug: 'audiovisuel',
    description: 'Caméras, sonorisation et équipements vidéo.',
    icon: 'Camera',
    color: '#2563EB',
  },
  {
    name: 'Énergie solaire',
    slug: 'energie-solaire',
    description: 'Panneaux solaires, batteries et onduleurs.',
    icon: 'Sun',
    color: '#D97706',
  },
  {
    name: 'Climatisation',
    slug: 'climatisation',
    description: 'Climatiseurs et équipements frigorifiques.',
    icon: 'Snowflake',
    color: '#0891B2',
  },
  {
    name: 'Autres',
    slug: 'autres',
    description: 'Autres produits et équipements.',
    icon: 'LayoutGrid',
    color: '#64748B',
  },
];

async function main() {
  console.log('Initialisation des catégories DAYKARA...');

  for (const [index, category] of categories.entries()) {
    const existing = await prisma.shopCategory.findFirst({
      where: {
        OR: [
          { slug: category.slug },
          {
            name: {
              equals: category.name,
              mode: 'insensitive',
            },
          },
        ],
      },
    });

    if (existing) {
      console.log(`Déjà existante : ${existing.name}`);
      continue;
    }

    const created = await prisma.shopCategory.create({
      data: {
        ...category,
        isActive: true,
        displayOrder: index + 1,
      },
    });

    console.log(`Catégorie créée : ${created.name}`);
  }

  const total = await prisma.shopCategory.count();

  console.log('Initialisation terminée.');
  console.log(`Total des catégories : ${total}`);
}

main()
  .catch((error) => {
    console.error('Erreur pendant l’initialisation :', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });