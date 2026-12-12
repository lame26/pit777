const paths = {
  slot: 'M3 7h16v12H3z M5 4h12v3 M6 10v4m4-4v4m5-4v4 M6 17h9 M19 13h3V7',
  atm: 'M4 3h16v18H4z M7 6h10v5H7z M7 15h4m3 0h3m-10 3h10',
  shop: 'M3 4h18v16H3z M5 14h14 M8 7l2 3-2 2-2-2z M14 8h3v4h-3z',
  phone: 'M3 9q0-6 9-6t9 6l-4 2-2-4H9l-2 4z M9 12h6l4 6v2H5v-2z',
  volume: 'M3 9h4l5-5v16l-5-5H3z M15 8q4 4 0 8m3-11q7 7 0 14',
  mute: 'M3 9h4l5-5v16l-5-5H3z M16 9l5 6m0-6-5 6',
  book: 'M3 4h6q2 0 3 2 1-2 3-2h6v14h-6q-2 0-3 2-1-2-3-2H3z M12 6v14',
  coin: 'M18 5q3 2 3 6 0 7-9 9-7 1-9-4-3-7 6-11 5-2 9 0z M8 10l6 4m-2-7 5 4',
  ticket: 'M3 6h18v4q-4 2 0 4v4H3v-4q4-2 0-4z M15 7v2m0 2v2m0 2v2',
  arrow: 'M4 12h15m-6-6 6 6-6 6',
  log: 'M4 4h16v16H4z M7 9l3 3-3 3m5 0h5',
  cross: 'M5 5l14 14M19 5 5 19',
  pot: 'M4 8h16l-2 12H6z M7 4h10v4',
  file: 'M5 3h10l4 4v14H5z M14 3v5h5 M8 12h8m-8 4h6',
  bolt: 'M13 2 5 14h6l-1 8 9-14h-7z',
  eye: 'M2 12q10-14 20 0-10 14-20 0z M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
};
export type IconName = keyof typeof paths;
export function Icon({ name, size = 18 }: { name: IconName; size?: number }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}
export function Mark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 42 42" width="42" height="42">
      <path fill="currentColor" d="M3 5h29l7 7v24H10l-7-7z" />
      <path fill="#191b17" d="M9 11h8l-3 9-5 3zm10 0h8l-3 12-6 4zm10 0h5l-3 16-7 5z" />
    </svg>
  );
}
