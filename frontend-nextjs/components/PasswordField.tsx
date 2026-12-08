'use client';

import { useState } from 'react';

// Puntaje de 0 a 4 según longitud y variedad de caracteres
export function passwordScore(value: string) {
  if (!value) return 0;
  let score = 0;
  if (value.length >= 8) score++;
  if (/[a-z]/.test(value) && /[A-Z]/.test(value)) score++;
  if (/\d/.test(value)) score++;
  if (/[^A-Za-z0-9]/.test(value) && value.length >= 8) score++;
  if (value.length < 8) return Math.min(score, 1);
  return Math.max(score, 1);
}

const LEVELS = ['', 'Débil', 'Regular', 'Buena', 'Fuerte'];

interface Props {
  label?: string;
  name?: string;
  value: string;
  onChange: (value: string) => void;
  showStrength?: boolean;
  autoComplete?: string;
  minLength?: number;
}

export default function PasswordField({ label = 'Contraseña', name = 'password', value, onChange, showStrength, autoComplete, minLength = 1 }: Props) {
  const [visible, setVisible] = useState(false);
  const score = passwordScore(value);

  return (
    <div className="field">
      <label htmlFor={name}>{label}</label>
      <div className="pw-wrap">
        <input
          id={name}
          name={name}
          type={visible ? 'text' : 'password'}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          required
          minLength={minLength}
          maxLength={72}
          autoComplete={autoComplete}
        />
        <button type="button" className="eye" onClick={() => setVisible((v) => !v)} aria-label={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'} aria-pressed={visible}>
          {visible ? (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M17.9 17.9A10.600 10.600 0 0 1 12 20C5 20 1 12 1 12a18.500 18.500 0 0 1 5.100-5.900M9.900 4.200A9.500 9.500 0 0 1 12 4c7 0 11 8 11 8a18.600 18.600 0 0 1-2.200 3.200M1 1l22 22M14.100 14.100a3 3 0 1 1-4.200-4.200" /></svg>
          ) : (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8S1 12 1 12z" /><circle cx="12" cy="12" r="3" /></svg>
          )}
        </button>
      </div>
      {showStrength && (
        <div className="strength" aria-live="polite">
          <div className="strength-bars" data-level={score}>
            {[1, 2, 3, 4].map((n) => <span key={n} className={n <= score ? 'on' : ''} />)}
          </div>
          <small>{value ? `Seguridad: ${LEVELS[score]}` : 'Usa 8 o más caracteres, mayúsculas, números y símbolos.'}</small>
        </div>
      )}
    </div>
  );
}
