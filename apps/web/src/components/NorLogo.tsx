export function NorLogo() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 204 82" role="img" aria-label="Nor">
      <path
        fill="currentColor"
        transform="translate(2.00 76) scale(0.05 -0.05)"
        d="M672 35 827 67V567Q827 653 805.0 704.5Q783 756 733.5 778.5Q684 801 600 801Q532 801 456 776Q384 751 316 697V67L471 35V0H59V35L214 67V756Q198 763 159.0 775.0Q120 787 52 804V830L288 901H302L315 740Q362 780 400 808Q452 845 496.0 865.0Q540 885 581.5 893.0Q623 901 667 901Q807 901 868.0 827.5Q929 754 929 596V67L1084 35V0H672Z"
      />
      <path
        fill="currentColor"
        transform="translate(55.60 76) scale(0.05 -0.05)"
        d="M521 39Q614 39 686.0 80.5Q758 122 799.5 207.5Q841 293 841 423Q841 553 801.0 647.0Q761 741 689.0 791.5Q617 842 518 842Q426 842 354.0 800.0Q282 758 240.5 672.5Q199 587 199 457Q199 328 238.5 234.0Q278 140 350.5 89.5Q423 39 521 39ZM517 -20Q391 -20 293.0 36.0Q195 92 139.5 194.0Q84 296 84 433Q84 575 140.0 680.0Q196 785 294.5 843.0Q393 901 522 901Q649 901 747.0 845.0Q845 789 900.5 687.5Q956 586 956 448Q956 305 900.0 200.0Q844 95 745.0 37.5Q646 -20 517 -20Z"
      />
      <path
        fill="currentColor"
        transform="translate(105.55 76) scale(0.05 -0.05)"
        d="M611 895Q650 895 667.5 876.0Q685 857 685 826Q685 792 665.5 770.0Q646 748 612 748Q592 748 572.5 752.5Q553 757 532.0 761.5Q511 766 484 766Q460 766 431.5 759.0Q403 752 371 737Q344 724 316 704V67L485 35V0H59V35L214 67V756Q201 762 177.0 769.5Q153 777 121.0 786.0Q89 795 52 804V830L294 901H309L315 742Q367 781 407 808Q459 842 497.0 861.0Q535 880 562.0 887.5Q589 895 611 895Z"
      />
      <rect x="144.20" y="77.50" width="40.00" height="4.50" fill="currentColor" />
      <circle cx="195.70" cy="22.00" r="6.50" fill="#E5372B" />
    </svg>
  );
}

export function PixelAvatar({ seed, size = 36 }: { seed: string; size?: number }) {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const cells: { x: number; y: number }[] = [];
  for (let y = 0; y < 5; y++) {
    for (let x = 0; x < 3; x++) {
      const bit = (hash >>> ((y * 3 + x) % 24)) & 1;
      if (bit) {
        cells.push({ x, y });
        if (x < 2) cells.push({ x: 4 - x, y });
      }
    }
  }
  return (
    <svg
      className="seat-card__avatar"
      width={size}
      height={size}
      viewBox="0 0 5 5"
      aria-hidden="true"
    >
      {cells.map((c, idx) => (
        <rect key={idx} x={c.x} y={c.y} width={1} height={1} fill="currentColor" />
      ))}
    </svg>
  );
}
