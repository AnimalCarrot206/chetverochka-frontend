import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { User } from '@/entities/user/model/types';
import { AuthContext, type AuthContextValue } from '@/features/auth/model/auth-context';
import { DeliveryRoutePage } from './DeliveryRoutePage';

const deliveryMocks = vi.hoisted(() => ({
  getFreeOrders: vi.fn(),
  packOrder: vi.fn(),
  readyOrder: vi.fn(),
  claimOrder: vi.fn(),
  releaseOrder: vi.fn(),
  getDeliveryRoute: vi.fn(),
  getOrderParcels: vi.fn(),
  getParcel: vi.fn(),
  pickupParcel: vi.fn(),
  deliverParcel: vi.fn(),
  acceptParcel: vi.fn(),
  createParcelIssue: vi.fn(),
  resolveIssue: vi.fn(),
}));

vi.mock('@/features/deliveries/api/deliveryApi', () => deliveryMocks);

const courier: User = {
  id: 'cour-1',
  email: 'courier@example.com',
  fullName: 'Курьер',
  phone: null,
  role: 'COURIER',
  status: 'ACTIVE',
  verifiedAt: '2026-01-01T00:00:00.000Z',
  createdAt: '2026-01-01T00:00:00.000Z',
  version: 1,
  supplier: null,
};

const orderId = '11111111-1111-1111-1111-111111111111';
const address = 'Москва, зал А, 1';

const parcel = {
  id: '22222222-2222-2222-2222-222222222222',
  orderId,
  number: 1,
  status: 'PREPARED',
  version: 2,
  pickedAt: null,
  deliveredAt: null,
  acceptedAt: null,
  lines: [{ orderLineId: 'line-1', name: 'Стаканы', unitCode: 'шт', quantity: '5.000' }],
};

function renderPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const auth: AuthContextValue = {
    user: courier,
    role: courier.role,
    status: courier.status,
    isLoading: false,
    login: vi.fn<AuthContextValue['login']>(),
    logout: vi.fn<AuthContextValue['logout']>().mockResolvedValue(undefined),
    updateUser: vi.fn<AuthContextValue['updateUser']>(),
    refreshUser: vi.fn<AuthContextValue['refreshUser']>(),
  };
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/deliveries/route']}>
        <AuthContext.Provider value={auth}>
          <Routes>
            <Route path="/deliveries/route" element={<DeliveryRoutePage />} />
          </Routes>
        </AuthContext.Provider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  deliveryMocks.getDeliveryRoute.mockReset();
  deliveryMocks.getOrderParcels.mockReset();
  deliveryMocks.pickupParcel.mockReset();
  deliveryMocks.deliverParcel.mockReset();
  deliveryMocks.deliverParcel.mockResolvedValue({
    data: { ...parcel, status: 'DELIVERED', version: 4 },
  });
  deliveryMocks.getDeliveryRoute.mockResolvedValue({
    data: {
      stops: [
        {
          orderId,
          parcelIds: [parcel.id],
          kind: 'PICKUP',
          address,
          deadline: '2026-12-25T12:00:00.000Z',
        },
        {
          orderId,
          parcelIds: [parcel.id],
          kind: 'DELIVERY',
          address: 'Москва, склад 1',
          deadline: '2026-12-25T12:00:00.000Z',
        },
      ],
    },
  });
  deliveryMocks.getOrderParcels.mockResolvedValue({ data: [parcel] });
  deliveryMocks.pickupParcel.mockResolvedValue({
    data: { ...parcel, status: 'PICKED_UP', version: 3 },
  });
});

afterEach(() => {
  cleanup();
});

describe('DeliveryRoutePage', () => {
  it('renders ordered stops, encodes map address and marks parcel pickup', async () => {
    const user = userEvent.setup();
    renderPage();
    expect(await screen.findByText(address)).toBeInTheDocument();
    const mapLinks = screen.getAllByRole('link', { name: 'Открыть на карте' });
    expect(mapLinks[0]).toHaveAttribute(
      'href',
      `https://www.openstreetmap.org/search?query=${encodeURIComponent(address)}`,
    );
    expect(mapLinks[0]).toHaveAttribute('target', '_blank');
    await user.click(await screen.findByRole('button', { name: 'Отметить забор' }));
    await waitFor(() => {
      expect(deliveryMocks.pickupParcel).toHaveBeenCalledWith(parcel.id, { version: 2 });
    });
  });

  it('marks a picked-up parcel as delivered from the route', async () => {
    const user = userEvent.setup();
    deliveryMocks.getOrderParcels.mockResolvedValue({
      data: [{ ...parcel, status: 'PICKED_UP', version: 3 }],
    });
    renderPage();
    await user.click(await screen.findByRole('button', { name: 'Доставлено' }));
    await waitFor(() => {
      expect(deliveryMocks.deliverParcel).toHaveBeenCalledWith(parcel.id, { version: 3 });
    });
  });
});
