import { ImageResponse } from 'next/og';

export const size = {
  width: 96,
  height: 96,
};

export const contentType = 'image/png';

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: '#facc15',
          color: '#09090b',
          fontSize: 64,
          fontWeight: 900,
          borderRadius: 18,
        }}
      >
        P
      </div>
    ),
    {
      ...size,
    }
  );
}
