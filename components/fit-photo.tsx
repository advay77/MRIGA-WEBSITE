// Shows the whole photo inside any frame, whatever its shape: the photo is fitted (never
// cropped) and a soft, blurred copy of it fills the space around it. Used for scooter photos,
// where a crop cuts off mirrors or wheels.
export function FitPhoto({ src, alt, className = "" }: { src: string; alt: string; className?: string }) {
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element -- dynamic /media route */}
      <img className="fit-bg" src={src} alt="" aria-hidden="true" decoding="async" />
      {/* eslint-disable-next-line @next/next/no-img-element -- dynamic /media route */}
      <img className={`fit-img ${className}`.trim()} src={src} alt={alt} decoding="async" />
    </>
  );
}
