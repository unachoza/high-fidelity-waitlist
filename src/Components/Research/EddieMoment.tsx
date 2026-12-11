const art = '/research/assets/';
export default function EddieMoment({ pose, children }: { pose: 'thinking' | 'commentary' | 'delight' | 'microphone'; children?: string }) {
  return <figure className={`research-eddie research-eddie--${pose}`}>
    <img src={`${art}eddie-${pose}.webp`} alt="" decoding="async" />
    {children && <figcaption>{children}</figcaption>}
  </figure>;
}
