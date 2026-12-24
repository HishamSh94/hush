// The hint, on the TV and the phones: the first two letters, and an empty box for every other one.
export function Hint({ hint, label }: { hint: string[]; label: string }) {
  const words: string[][] = [[]];
  for (const box of hint) {
    if (box === ' ') words.push([]);
    else words.at(-1)!.push(box);
  }
  return (
    <div className="lg-hint" role="group" aria-label={`${label} ${hint.map((x) => x || '_').join(' ')}`}>
      {words.map((word, i) => (
        <span key={i} className="lg-word" aria-hidden="true">
          {word.map((box, k) => (
            <span key={k} className="lg-box">
              {box}
            </span>
          ))}
        </span>
      ))}
    </div>
  );
}
