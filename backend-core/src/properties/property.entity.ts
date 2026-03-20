import { Column, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

@Entity({ name: 'properties' })
export class Property {
  @PrimaryGeneratedColumn('increment', { type: 'bigint' })
  id!: string;

  @Column({ type: 'text' })
  title!: string;

  @Column({ type: 'text' })
  description!: string;

  @Column({ type: 'numeric', precision: 14, scale: 2 })
  price!: string;

  @Column({ type: 'int' })
  bhk!: number;

  @Column({ name: 'area_sqft', type: 'int', nullable: true })
  areaSqft!: number | null;

  @Column({ name: 'property_type', type: 'varchar', length: 50, nullable: true })
  propertyType!: string | null;

  @Column({ name: 'image_urls', type: 'text', array: true, nullable: true })
  imageUrls!: string[] | null;

  @Index()
  @Column({ type: 'varchar', length: 100, nullable: true })
  city!: string | null;

  @Column({ type: 'varchar', length: 150, nullable: true })
  locality!: string | null;

  // Stored as geography(Point, 4326) in DB; returned as GeoJSON or WKT
  @Column({ type: 'json', nullable: true })
  coordinates!: any;

  // description_embedding VECTOR(768) in DB; map as simple 'vector' column type
  @Column({ name: 'description_embedding', type: 'vector', nullable: true })
  descriptionEmbedding!: number[] | null;

  @Column({ name: 'created_at', type: 'timestamptz', default: () => 'CURRENT_TIMESTAMP' })
  createdAt!: Date;

  @Column({ name: 'updated_at', type: 'timestamptz', default: () => 'CURRENT_TIMESTAMP' })
  updatedAt!: Date;
}

