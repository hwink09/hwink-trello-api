import { Column, Entity, Unique } from 'typeorm';
import { BaseEntity } from '../../../shared/entities/base.entity.js';
import { UserRole } from '../user-role.enum.js';

@Entity('user')
@Unique('uq_user_email', ['email'])
export class User extends BaseEntity {
  @Column({ type: 'text' })
  name: string;

  @Column({ type: 'text' })
  email: string;

  @Column({ name: 'email_verified', type: 'boolean', default: false })
  emailVerified: boolean;

  @Column({ type: 'text', nullable: true })
  image: string | null;

  @Column({
    type: 'enum',
    enum: UserRole,
    default: UserRole.CLIENT,
  })
  role: UserRole;
}
