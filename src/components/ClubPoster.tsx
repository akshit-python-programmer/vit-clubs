import { Link } from 'react-router';
import type { Club, Role } from '../lib/types';
import { BASE_PATH, ROLE_LABEL } from '../config';

/** The club's identity: its colour field, emoji and condensed name. */
export function ClubPoster({ club, unread = 0, role }: { club: Club; unread?: number; role?: Role | null }) {
  return (
    <Link
      to={`/c/${club.id}`}
      style={{ ['--h' as string]: club.hue }}
      className="poster group flex aspect-[4/5] flex-col justify-between rounded-[22px] p-4 transition-transform duration-200 active:scale-[0.98] sm:p-5"
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-[26px] leading-none" aria-hidden>
          {club.id === 'iic' ? <img src={BASE_PATH + '/brand/iic.png'} alt="" className="w-full max-w-28 rounded-sm bg-white p-1" /> : club.emoji}
        </span>
        {unread > 0 && (
          <span className="rounded-full bg-white px-2 py-0.5 text-[12px] font-bold text-black">
            {unread > 9 ? '9+' : unread} new
          </span>
        )}
      </div>
      <div>
        <h3 className="poster-title text-[clamp(28px,8.5vw,40px)] sm:text-[40px]">{club.short}</h3>
        <p className="mt-2 text-[12.5px] font-medium opacity-80">
          {role && role !== 'member' ? ROLE_LABEL[role] : club.category}
        </p>
      </div>
    </Link>
  );
}
