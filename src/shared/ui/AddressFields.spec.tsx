import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { EMPTY_ADDRESS, type AddressParts } from '@/shared/lib/address';
import { AddressFields } from './AddressFields';

afterEach(() => {
  cleanup();
});

function Harness({ initial = EMPTY_ADDRESS }: { initial?: AddressParts }) {
  const [value, setValue] = useState<AddressParts>(initial);
  return <AddressFields idPrefix="test-address" value={value} onChange={setValue} />;
}

describe('AddressFields', () => {
  it('renders four fields and updates the matching part', async () => {
    const user = userEvent.setup();
    render(<Harness />);

    expect(screen.getByLabelText('Город')).toBeInTheDocument();
    expect(screen.getByLabelText('Улица / проспект / переулок')).toBeInTheDocument();
    expect(screen.getByLabelText('Дом / корпус')).toBeInTheDocument();
    expect(screen.getByLabelText('Офис / помещение')).toBeInTheDocument();

    await user.type(screen.getByLabelText('Город'), 'Пермь');
    await user.type(screen.getByLabelText('Улица / проспект / переулок'), 'ул. Ленина');
    await user.type(screen.getByLabelText('Дом / корпус'), '10');
    await user.type(screen.getByLabelText('Офис / помещение'), 'оф. 205');

    expect(screen.getByLabelText('Город')).toHaveValue('Пермь');
    expect(screen.getByLabelText('Улица / проспект / переулок')).toHaveValue('ул. Ленина');
    expect(screen.getByLabelText('Дом / корпус')).toHaveValue('10');
    expect(screen.getByLabelText('Офис / помещение')).toHaveValue('оф. 205');
  });
});
