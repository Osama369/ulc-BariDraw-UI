// What the scheme buttons accept and how many entries each one makes. The entries
// themselves are made by the handlers in Center.jsx; this only drives the phone
// screen, which lights up the schemes that fit the typed number.

const distinctArrangements = (digits, size) => {
  const out = new Set();
  const walk = (prefix, rest) => {
    if (prefix.length === size) { out.add(prefix); return; }
    for (let i = 0; i < rest.length; i += 1) walk(prefix + rest[i], rest.slice(0, i) + rest.slice(i + 1));
  };
  walk('', digits);
  return out.size;
};

// Stars match the buttons on the desktop screen.
export const SCHEMES = [
  { id: 'paltiAkr', name: 'Palti AKR', stars: 2, needs: '3 to 8 digits', count: (n) => (n.length >= 3 ? distinctArrangements(n, 2) : 0) },
  { id: 'paltiTandula', name: 'Palti Tandula', stars: 3, needs: '3 to 8 digits', count: (n) => (n.length >= 3 ? distinctArrangements(n, 3) : 0) },
  { id: 'tandola24', name: '24 tandola', stars: 3, needs: '3 digits', count: (n) => (n.length === 3 ? 24 : 0) },
  { id: 'tandulla12', name: '12 tandulla', stars: 3, needs: '3 digits with two the same, like 112', count: (n) => (n.length === 3 && new Set(n).size === 2 ? 12 : 0) },
  { id: 'pangoraPalti', name: 'Pangora palti', stars: 4, needs: '4 digits', count: (n) => (n.length === 4 ? distinctArrangements(n, 4) : 0) },
  { id: 'akr6', name: 'AKR 6 jaga', stars: 0, needs: '2 digits', count: (n) => (n.length === 2 ? 6 : 0) },
  { id: 'fmbAkr', name: 'F+M+B AKR', stars: 0, needs: '2 digits', count: (n) => (n.length === 2 ? 3 : 0) },
  { id: 'ringAkr', name: 'Ring + AKR', stars: 0, needs: '3 digits', count: (n) => (n.length === 3 ? 2 : 0) },
];

// Entries a scheme makes from this number, 0 when it does not fit.
export const schemeEntryCount = (scheme, no) => (/^\d{2,8}$/.test(no) ? scheme.count(no) : 0);

// Entries a direct entry makes: + stands for "every digit here".
export const directEntryCount = (no) => {
  if (/^(\+\d{2}|\d\+\d|\d{2}\+|\+\d{3}|\d\+\d{2}|\d{2}\+\d)$/.test(no)) return 10;
  if (/^(\+\+\d{2}|\d\+\+\d|\+\d{2}\+|\+\d\+\d)$/.test(no)) return 100;
  return 1;
};
