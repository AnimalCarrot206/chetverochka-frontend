import type { AddressParts, AddressValidationErrors } from '@/shared/lib/address';
import { cn } from '@/shared/lib/cn';

const inputClassName =
  'min-h-10 w-full min-w-0 rounded-lg border border-border bg-card px-3 py-2 text-sm text-foreground transition-colors placeholder:text-muted-foreground aria-[invalid=true]:border-destructive';

interface AddressFieldProps {
  id: string;
  label: string;
  value: string;
  placeholder: string;
  error?: string;
  required?: boolean;
  disabled?: boolean;
  onChange: (value: string) => void;
}

function AddressField({
  id,
  label,
  value,
  placeholder,
  error,
  required = false,
  disabled = false,
  onChange,
}: AddressFieldProps) {
  const errorId = `${id}-error`;
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <input
        id={id}
        type="text"
        className={inputClassName}
        placeholder={placeholder}
        value={value}
        required={required}
        disabled={disabled}
        aria-required={required ? true : undefined}
        aria-invalid={error !== undefined ? true : undefined}
        aria-describedby={error !== undefined ? errorId : undefined}
        onChange={(event) => {
          onChange(event.target.value);
        }}
      />
      {error !== undefined ? (
        <p id={errorId} role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export interface AddressFieldsProps {
  idPrefix: string;
  value: AddressParts;
  onChange: (value: AddressParts) => void;
  errors?: AddressValidationErrors;
  label?: string;
  disabled?: boolean;
  className?: string;
}

export function AddressFields({
  idPrefix,
  value,
  onChange,
  errors,
  label,
  disabled = false,
  className,
}: AddressFieldsProps) {
  const update = (field: keyof AddressParts, fieldValue: string): void => {
    onChange({ ...value, [field]: fieldValue });
  };
  const generalError = errors?.address;

  return (
    <fieldset className={cn('flex min-w-0 flex-col gap-2', className)} disabled={disabled}>
      {label !== undefined ? <legend className="mb-1 text-sm font-medium">{label}</legend> : null}
      <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2">
        <AddressField
          id={`${idPrefix}-city`}
          label="Город"
          value={value.city}
          placeholder="Пермь"
          error={errors?.city}
          required
          disabled={disabled}
          onChange={(next) => {
            update('city', next);
          }}
        />
        <AddressField
          id={`${idPrefix}-street`}
          label="Улица / проспект / переулок"
          value={value.street}
          placeholder="ул. Ленина"
          error={errors?.street}
          required
          disabled={disabled}
          onChange={(next) => {
            update('street', next);
          }}
        />
        <AddressField
          id={`${idPrefix}-house`}
          label="Дом / корпус"
          value={value.house}
          placeholder="10 к. 2"
          error={errors?.house}
          required
          disabled={disabled}
          onChange={(next) => {
            update('house', next);
          }}
        />
        <AddressField
          id={`${idPrefix}-office`}
          label="Офис / помещение"
          value={value.office}
          placeholder="оф. 205"
          error={errors?.office}
          disabled={disabled}
          onChange={(next) => {
            update('office', next);
          }}
        />
      </div>
      {generalError !== undefined ? (
        <p role="alert" className="text-sm text-destructive">
          {generalError}
        </p>
      ) : null}
    </fieldset>
  );
}
