import { apiClient } from "./api-client";

/** A booking that no service request has been created for yet, such as one made on the website. */
export interface WaitingBooking {
  bookingId: number;
  bookingReference: string;
  status: string;
  serviceName: string;
  customerName: string;
  mobileNumber: string;
  slotDate: string;
  slotLabel: string;
  sourceChannel: string;
  addressSummary: string;
  operationalStatus: string | null;
}

export const bookingInboxRepository = {
  async listWaiting(): Promise<WaitingBooking[]> {
    // the client interceptor already reduces a paged response to its list of items
    const response = await apiClient.get<WaitingBooking[]>("/api/bookings", { params: { pageSize: 100 } });
    return response.data.filter((booking) => !booking.operationalStatus && booking.status !== "Cancelled");
  },

  async createServiceRequest(bookingId: number): Promise<number> {
    const response = await apiClient.post<{ serviceRequestId: number }>(`/api/service-requests/from-booking/${bookingId}`);
    return response.data.serviceRequestId;
  },
};
