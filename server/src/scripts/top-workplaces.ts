import axios from 'axios';

const API_BASE = process.env.API_BASE_URL || 'http://localhost:3000';

interface Workplace {
  id: number;
  name: string;
  status: number;
}

interface Shift {
  id: number;
  workplaceId: number;
  workerId: number | null;
  cancelledAt: string | null;
  endAt: string;
}

interface PaginatedResponse<T> {
  data: T[];
  links: { next?: string };
}

async function fetchAll<T>(url: string): Promise<T[]> {
  let results: T[] = [];
  let nextUrl: string | undefined = url;
  while (nextUrl) {
    const res: { data: PaginatedResponse<T> } = await axios.get<PaginatedResponse<T>>(nextUrl);
    results = results.concat(res.data.data);
    nextUrl = res.data.links.next;
    if (nextUrl && !nextUrl.startsWith('http')) {
      // Relative next link
      nextUrl = API_BASE + nextUrl;
    }
  }
  return results;
}

(async () => {
  try {
    // 1. Fetch all workplaces
    const workplaces = await fetchAll<Workplace>(`${API_BASE}/workplaces`);
    const activeWorkplaces = workplaces.filter(w => w.status === 0);
    const activeWorkplaceIds = new Set(activeWorkplaces.map(w => w.id));
    console.log(activeWorkplaceIds)
    // 2. Fetch all shifts
    const shifts = await fetchAll<Shift>(`${API_BASE}/shifts`);
    const now = new Date();
    // 3. Filter completed shifts
    const completedShifts = shifts.filter(s =>
      s.workerId !== null &&
      s.cancelledAt === null &&
      new Date(s.endAt) < now &&
      activeWorkplaceIds.has(s.workplaceId)
    );
    console.log(completedShifts)


    // 4. Count completed shifts per workplace
    const shiftCount: Record<number, number> = {};
    for (const shift of completedShifts) {
      shiftCount[shift.workplaceId] = (shiftCount[shift.workplaceId] || 0) + 1;
    }
    console.log(shiftCount)

    // 5. Sort workplaces by completed shift count
    const topWorkplaces = activeWorkplaces
      .map(w => ({ name: w.name, shifts: shiftCount[w.id] || 0 }))
      .sort((a, b) => b.shifts - a.shifts)
      .slice(0, 3);

    // 6. Output in required format
    console.log(JSON.stringify(topWorkplaces, null, 2));
  } catch (err) {
    // Only output error to stderr, not stdout
    console.error(err);
    process.exit(1);
  }
})();
