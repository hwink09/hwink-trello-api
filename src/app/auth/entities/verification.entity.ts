import { Column, Entity, Index } from 'typeorm';
import { BaseEntity } from '../../../shared/entities/base.entity.js';

@Entity('verification')
export class Verification extends BaseEntity {
  @Index('idx_verification_identifier')
  @Column({ type: 'text' })
  identifier: string;

  @Column({ type: 'text', select: false })
  value: string;

  @Column({ name: 'expires_at', type: 'timestamptz' })
  expiresAt: Date;
}
