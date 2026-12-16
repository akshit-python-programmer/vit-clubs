import type { Timestamp } from 'firebase/firestore';
import type { ReactionKey } from '../config';

export type Role = 'member' | 'core' | 'lead' | 'faculty';

export interface Club {
  id: string;
  name: string;
  short: string;
  tagline: string;
  about: string;
  category: string;
  hue: number;
  emoji: string;
}

export interface Membership {
  id: string;
  clubId: string;
  email: string;
  role: Role;
  name: string;
  uid: string;
  via: string;
  joinedAt: Timestamp;
}

export interface Poll {
  question: string;
  options: string[];
  multi: boolean;
  anonymous: boolean;
  closesAt: Timestamp | null;
  counts: Record<string, number>;
  voters: number;
}

export interface Announcement {
  id: string;
  body: string;
  pinned: boolean;
  authorUid: string;
  authorName: string;
  createdAt: Timestamp;
  editedAt?: Timestamp;
  reactions: Record<ReactionKey, number>;
  poll?: Poll;
}

export interface Notice {
  id: string;
  title: string;
  body: string;
  membersOnly: boolean;
  important: boolean;
  authorName: string;
  createdAt: Timestamp;
}

export interface ClubEvent {
  id: string;
  title: string;
  about: string;
  venue: string;
  startsAt: Timestamp;
  endsAt: Timestamp;
  capacity: number | null;
  registered: number;
  authorName: string;
}

export interface Attendance {
  id: string;
  clubId: string;
  eventId: string;
  email: string;
  name: string;
  method: 'qr' | 'manual';
  at: Timestamp;
}

export interface Registration {
  id: string;
  clubId: string;
  eventId: string;
  email: string;
  name: string;
  at: Timestamp;
}

export interface Award {
  id: string;
  clubId: string;
  email: string;
  name: string;
  title: string;
  icon: string;
  reason: string;
  awardedBy: string;
  at: Timestamp;
}

export interface Profile {
  email: string;
  name: string;
  regNo: string;
}

export interface Vote {
  id: string;
  aid: string;
  options: string[];
  name: string;
}

export interface ReactionDoc {
  id: string;
  aid: string;
  e: Partial<Record<ReactionKey, boolean>>;
}
