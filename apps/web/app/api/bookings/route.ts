import { NextResponse } from 'next/server';

export interface BookingItem {
  id: string;
  customer: string;
  email: string;
  packageTitle: string;
  city: string;
  date: string;
  partySize: number;
  guide: string;
  status: 'CONFIRMED' | 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
  totalPkr: number;
  gateway: string;
  safetyActive: boolean;
  createdAt?: string;
}

// In-memory store initialized with baseline seed bookings
let liveBookings: BookingItem[] = [
  {
    id: 'BK-1089',
    customer: 'Sara Jenkins',
    email: 'sara.jenkins@gmail.com',
    packageTitle: 'Walled City Heritage Walk',
    city: 'Lahore',
    date: '2026-11-20',
    partySize: 2,
    guide: 'Tariq Mehmood',
    status: 'CONFIRMED',
    totalPkr: 10000,
    gateway: 'STRIPE (USD)',
    safetyActive: true,
    createdAt: '2026-11-12T10:00:00Z',
  },
  {
    id: 'BK-1088',
    customer: 'Amina & Haris',
    email: 'amina.h@outlook.com',
    packageTitle: 'Zaiqa-e-Lahore – Food Trail',
    city: 'Lahore',
    date: '2026-11-18',
    partySize: 2,
    guide: 'Ayesha Riaz',
    status: 'IN_PROGRESS',
    totalPkr: 7000,
    gateway: 'SAFEPAY (PKR)',
    safetyActive: true,
    createdAt: '2026-11-11T14:30:00Z',
  },
  {
    id: 'BK-1087',
    customer: 'David Miller',
    email: 'david.m@yahoo.com',
    packageTitle: 'Margalla Sunrise Hike',
    city: 'Islamabad',
    date: '2026-11-14',
    partySize: 2,
    guide: 'Bilal Hussain',
    status: 'COMPLETED',
    totalPkr: 6000,
    gateway: 'STRIPE (GBP)',
    safetyActive: false,
    createdAt: '2026-11-10T09:15:00Z',
  },
  {
    id: 'BK-1086',
    customer: 'Fatima Malik',
    email: 'fatima.m@company.ae',
    packageTitle: 'Capital City Cultural Tour',
    city: 'Islamabad',
    date: '2026-11-03',
    partySize: 2,
    guide: 'Zara Ahmed',
    status: 'COMPLETED',
    totalPkr: 12000,
    gateway: 'STRIPE (USD)',
    safetyActive: true,
    createdAt: '2026-11-03T11:00:00Z',
  },
  {
    id: 'BK-1085',
    customer: 'Usman Qureshi',
    email: 'usman.q@gmail.com',
    packageTitle: 'Walled City Heritage Walk',
    city: 'Lahore',
    date: '2026-11-02',
    partySize: 4,
    guide: 'Tariq Mehmood',
    status: 'CANCELLED',
    totalPkr: 20000,
    gateway: 'SAFEPAY (JazzCash)',
    safetyActive: false,
    createdAt: '2026-11-02T16:20:00Z',
  },
];

// CORS headers to allow apps/admin and external callers to fetch data seamlessly
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: corsHeaders });
}

export async function GET() {
  return NextResponse.json(
    {
      success: true,
      count: liveBookings.length,
      data: liveBookings,
    },
    { headers: corsHeaders }
  );
}

export async function POST(req: Request) {
  try {
    const body = await req.json();

    const newBooking: BookingItem = {
      id: body.id || `BK-${Math.floor(1090 + liveBookings.length)}`,
      customer: body.customer || 'Guest Traveller',
      email: body.email || 'guest@daastaan.com',
      packageTitle: body.packageTitle || 'Curated Pakistan Experience',
      city: body.city || 'Lahore',
      date: body.date || new Date().toISOString().split('T')[0],
      partySize: body.partySize || 2,
      guide: body.guide || 'Tariq Mehmood',
      status: body.status || 'CONFIRMED',
      totalPkr: body.totalPkr || 15000,
      gateway: body.gateway || 'STRIPE (USD)',
      safetyActive: Boolean(body.safetyActive ?? true),
      createdAt: new Date().toISOString(),
    };

    // Prepend to top of list
    liveBookings = [newBooking, ...liveBookings];

    return NextResponse.json(
      {
        success: true,
        message: 'Booking created and synchronized with Admin Operations',
        data: newBooking,
      },
      { status: 201, headers: corsHeaders }
    );
  } catch (error: any) {
    return NextResponse.json(
      {
        success: false,
        error: error?.message || 'Failed to create booking',
      },
      { status: 400, headers: corsHeaders }
    );
  }
}
