import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Property } from './property.entity';

export interface SearchFilters {
  title?: string;
  minPrice?: number;
  maxPrice?: number;
  minBhk?: number;
  maxBhk?: number;
  city?: string;
  locality?: string;
  limit?: number;
  offset?: number;
}

@Injectable()
export class PropertiesService {
  constructor(
    @InjectRepository(Property)
    private propertiesRepository: Repository<Property>,
  ) {}

  /**
   * Search properties with optional filters.
   * Returns properties with coordinates parsed from geography.
   */
  async searchHybrid(filters: SearchFilters = {}) {
    const {
      title,
      minPrice,
      maxPrice,
      minBhk,
      maxBhk,
      city,
      locality,
      limit = 100,
      offset = 0,
    } = filters;

    let query = this.propertiesRepository.createQueryBuilder('p');

    if (title) {
      query = query.andWhere(
        "p.title ILIKE :title OR p.description ILIKE :title",
        { title: `%${title}%` },
      );
    }

    if (minPrice !== undefined) {
      query = query.andWhere('CAST(p.price AS DECIMAL) >= :minPrice', {
        minPrice,
      });
    }

    if (maxPrice !== undefined) {
      query = query.andWhere('CAST(p.price AS DECIMAL) <= :maxPrice', {
        maxPrice,
      });
    }

    if (minBhk !== undefined) {
      query = query.andWhere('p.bhk >= :minBhk', { minBhk });
    }

    if (maxBhk !== undefined) {
      query = query.andWhere('p.bhk <= :maxBhk', { maxBhk });
    }

    if (city) {
      query = query.andWhere('p.city ILIKE :city', { city: `%${city}%` });
    }

    if (locality) {
      query = query.andWhere('p.locality ILIKE :locality', {
        locality: `%${locality}%`,
      });
    }

    const properties = await query
      .orderBy('p.created_at', 'DESC')
      .take(limit)
      .skip(offset)
      .getMany();

    // Parse coordinates from various formats
    return properties.map((prop) => {
      const parsed = this.parseCoordinates(prop.coordinates);
      return {
        id: prop.id,
        title: prop.title,
        description: prop.description,
        price: prop.price,
        bhk: prop.bhk,
        areaSqft: prop.areaSqft,
        propertyType: prop.propertyType,
        imageUrls: prop.imageUrls,
        city: prop.city,
        locality: prop.locality,
        coordinates: prop.coordinates,
        lat: parsed.lat,
        lng: parsed.lng,
      };
    });
  }

  /**
   * Get a single property by ID
   */
  async getById(id: string) {
    const property = await this.propertiesRepository.findOne({ where: { id } });

    if (!property) {
      return null;
    }

    const parsed = this.parseCoordinates(property.coordinates);
    return {
      id: property.id,
      title: property.title,
      description: property.description,
      price: property.price,
      bhk: property.bhk,
      areaSqft: property.areaSqft,
      propertyType: property.propertyType,
      imageUrls: property.imageUrls,
      city: property.city,
      locality: property.locality,
      coordinates: property.coordinates,
      lat: parsed.lat,
      lng: parsed.lng,
    };
  }

  /**
   * Parse coordinates from multiple formats (WKB, WKT, GeoJSON, or raw strings)
   */
  private parseCoordinates(
    coordinates: any,
  ): { lat: number | null; lng: number | null } {
    if (!coordinates) {
      return { lat: null, lng: null };
    }

    // Handle GeoJSON format: { type: 'Point', coordinates: [lng, lat] }
    if (
      typeof coordinates === 'object' &&
      coordinates.type === 'Point' &&
      Array.isArray(coordinates.coordinates) &&
      coordinates.coordinates.length >= 2
    ) {
      return {
        lng: coordinates.coordinates[0],
        lat: coordinates.coordinates[1],
      };
    }

    // Handle WKT format: "POINT(lng lat)"
    if (typeof coordinates === 'string') {
      // Try WKT format first
      const wktMatch = coordinates.match(
        /POINT\s*\(\s*([-\d.]+)\s+([-\d.]+)\s*\)/,
      );
      if (wktMatch) {
        return {
          lng: parseFloat(wktMatch[1]),
          lat: parseFloat(wktMatch[2]),
        };
      }

      // Try parsing as WKB (hex string from PostGIS)
      // WKB format: 01 [byte order] + 0100020 [geom type] + E6100000 [SRID] + [coordinates as doubles]
      if (coordinates.length > 32 && /^[0-9a-fA-F]+$/.test(coordinates)) {
        try {
          return this.parseWKB(coordinates);
        } catch (e) {
          // Failed to parse WKB, fall through
        }
      }

      // Try parsing as JSON string
      try {
        const parsed = JSON.parse(coordinates);
        if (
          parsed.type === 'Point' &&
          Array.isArray(parsed.coordinates) &&
          parsed.coordinates.length >= 2
        ) {
          return {
            lng: parsed.coordinates[0],
            lat: parsed.coordinates[1],
          };
        }
      } catch (e) {
        // Not JSON
      }
    }

    return { lat: null, lng: null };
  }

  /**
   * Parse WKB (Well-Known Binary) coordinates from PostGIS
   * WKB format: byte order + geometry type + SRID + coordinate values
   */
  private parseWKB(
    hex: string,
  ): { lat: number | null; lng: number | null } {
    // Remove spaces and convert to uppercase for consistency
    hex = hex.replace(/\s/g, '').toUpperCase();

    // Minimum length: 1 (byte order) + 8 (type) + 8 (SRID) + 16 (two doubles) = 50 hex chars
    if (hex.length < 50) {
      throw new Error('WKB string too short');
    }

    // Byte order: 01 = little endian, 00 = big endian
    const byteOrder = hex.substring(0, 2);
    const isLittleEndian = byteOrder === '01';

    // Coordinates start at offset 18 (after byte order + type + SRID = 1+4+4 bytes = 18 hex chars)
    // Each coordinate is 8 bytes (16 hex chars) as IEEE 754 double

    const coordHex = hex.substring(18);

    // First 16 chars = X (longitude)
    const lngHex = coordHex.substring(0, 16);
    // Next 16 chars = Y (latitude)
    const latHex = coordHex.substring(16, 32);

    const lng = this.hexToDouble(lngHex, isLittleEndian);
    const lat = this.hexToDouble(latHex, isLittleEndian);

    return { lng, lat };
  }

  /**
   * Convert hex string to IEEE 754 double
   */
  private hexToDouble(hex: string, isLittleEndian: boolean): number {
    // Convert hex string to byte array (big-endian first)
    const bytes: number[] = [];
    for (let i = 0; i < hex.length; i += 2) {
      bytes.push(parseInt(hex.substring(i, i + 2), 16));
    }

    // If little endian, reverse the byte array to get big-endian for DataView
    if (isLittleEndian) {
      bytes.reverse();
    }

    // Convert bytes to number using DataView (which expects big-endian by default)
    const buffer = new ArrayBuffer(8);
    const view = new Uint8Array(buffer);
    for (let i = 0; i < 8; i++) {
      view[i] = bytes[i];
    }

    return new DataView(buffer).getFloat64(0, false); // false = big-endian (we already reversed if needed)
  }
}
