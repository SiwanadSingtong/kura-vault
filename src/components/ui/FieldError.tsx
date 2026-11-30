import React from 'react';

interface FieldErrorProps {
  message?: string;
}

export const FieldError: React.FC<FieldErrorProps> = ({ message }) => {
  if (!message) return null;
  return (
    <p role="alert" className="mt-1 text-[11.5px] text-[var(--pastel-rose-text)]">
      {message}
    </p>
  );
};
