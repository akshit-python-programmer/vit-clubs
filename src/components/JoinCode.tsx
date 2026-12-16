import { useState } from 'react';
import { useNavigate } from 'react-router';
import { explain, joinWithCode } from '../lib/actions';
import { useMe } from '../lib/auth';
import { Button, Input, useToast } from './ui';

export function JoinCode({ compact }: { compact?: boolean }) {
  const { user, name } = useMe();
  const navigate = useNavigate();
  const toast = useToast();
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const clubId = await joinWithCode(code, user, name);
      toast('You’re in. Welcome to the club.');
      setCode('');
      navigate(`/c/${clubId}`);
    } catch (err) {
      setError(explain(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className={compact ? '' : 'rounded-[20px] border border-line bg-surface p-4 sm:p-5'}>
      {!compact && (
        <>
          <h2 className="display text-[19px] font-bold">Have a join code?</h2>
          <p className="mt-1 text-[14px] text-muted">Club leads share an 8-character code with new members.</p>
        </>
      )}
      <div className="mt-3 flex gap-2">
        <Input
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          placeholder="e.g. K7Q2M9XD"
          aria-label="Join code"
          autoCapitalize="characters"
          autoComplete="off"
          spellCheck={false}
          maxLength={32}
          className="tracking-[0.12em] uppercase placeholder:tracking-normal placeholder:normal-case"
        />
        <Button type="submit" busy={busy} disabled={code.trim().length < 6}>
          Join
        </Button>
      </div>
      {error && <p className="mt-2 text-[13.5px] text-danger">{error}</p>}
    </form>
  );
}
