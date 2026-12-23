/** One simple line icon for each of the twelve things to know, in order. */
const D = [
  'M7 3h7l4 4v14H7zM14 3v4h4M10 12h5M10 16h5',
  'M6 17h12l-1.5-2.5V10a4.5 4.5 0 0 0-9 0v4.5zM10.5 20h3M12 5.5V4',
  'M7 7h10v10H7zM10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4M11 14v-3h2v3',
  'M12 3l7 2.5V11c0 5-3 8-7 10-4-2-7-5-7-10V5.5zM9 12l2 2 4-4',
  'M4 8h4l1.5-2.5h5L16 8h4v11H4zM12 16.5a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4z',
  'M12 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6.5 19c0-3 2.4-5 5.500-5s5.500 2 5.500 5M5 12a2 2 0 1 1 1-3.700M19 12a2 2 0 1 0-1-3.700',
  'M12 3a2.500 2.500 0 0 1 2.500 2.500V11a2.500 2.500 0 0 1-5 0V5.500A2.500 2.500 0 0 1 12 3zM6.500 11a5.500 5.500 0 0 0 11 0M12 16.500V21M9 21h6',
  'M8.500 11a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5zM15.500 11a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5zM4 19c0-3 2-5 4.500-5 1.500 0 2.700.700 3.500 1.800.800-1.100 2-1.800 3.500-1.800 2.500 0 4.500 2 4.500 5',
  'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3.500 2',
  'M10 4l1.600 4.400L16 10l-4.400 1.600L10 16l-1.600-4.400L4 10l4.400-1.600zM17.500 14l.900 2.600 2.600.900-2.600.900-.900 2.600-.900-2.600-2.600-.900 2.600-.900z',
  'M3 8l4-2 5 2 5-2 4 2v7l-3 1-5 4-6-4-4-1zM12 8l-3 4c1.500 1.500 3 1 4-.500L17 15',
  'M4 5h13v9H9l-4 3v-3H4zM9 17h7l4 3v-3h1V9h-2',
];
export const Know = ({ n }: { n: number }) => (
  <span aria-hidden="true" className="grid h-[60px] w-[60px] shrink-0 place-items-center rounded-full border-[2.5px] border-[#0a46c2] bg-[#eaf4fc]"><svg viewBox="0 0 24 24" className="h-[34px] w-[34px]" fill="none" stroke="#0a46c2" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={D[n % D.length]} /></svg></span>
);
