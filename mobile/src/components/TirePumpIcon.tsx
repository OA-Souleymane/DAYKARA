import Svg, { Circle, G, Path, Rect } from "react-native-svg";

type TirePumpIconProps = {
  size?: number;
  color?: string;
  strokeWidth?: number;
};

/**
 * Icône Vulcanisateur DAYKARA : pneu à crampons, jante à cinq ouvertures
 * et pompe à air reliée par un flexible.
 * La silhouette et les ouvertures restent visibles sur les petits écrans.
 */
export default function TirePumpIcon({
  size = 24,
  color = "#475569",
  strokeWidth = 1.8,
}: TirePumpIconProps) {
  const lineWidth = strokeWidth * 1.17;

  return (
    <Svg width={size} height={size} viewBox="0 0 32 32">
      {/* Pneu : gomme pleine et centre transparent */}
      <Path
        fill={color}
        fillRule="evenodd"
        d="M18.51 8.00 L19.07 7.39 L22.93 7.39 L23.49 8.00 L24.29 7.75 L27.63 9.68 L27.81 10.49 L28.62 10.67 L30.55 14.01 L30.30 14.81 L30.91 15.37 L30.91 19.23 L30.30 19.79 L30.55 20.59 L28.62 23.93 L27.81 24.11 L27.63 24.92 L24.29 26.85 L23.49 26.60 L22.93 27.21 L19.07 27.21 L18.51 26.60 L17.71 26.85 L14.37 24.92 L14.19 24.11 L13.38 23.93 L11.45 20.59 L11.70 19.79 L11.09 19.23 L11.09 15.37 L11.70 14.81 L11.45 14.01 L13.38 10.67 L14.19 10.49 L14.37 9.68 L17.71 7.75 Z M27.5 17.3 A6.5 6.5 0 1 0 14.5 17.3 A6.5 6.5 0 1 0 27.5 17.3 Z"
      />

      {/* Jante : moyeu central et cinq ouvertures stylisées */}
      <G fill={color}>
        <Circle cx={21} cy={17.3} r={1.35} />
        <Circle cx={21.00} cy={13.40} r={1.18} />
        <Circle cx={24.71} cy={16.09} r={1.18} />
        <Circle cx={23.29} cy={20.46} r={1.18} />
        <Circle cx={18.71} cy={20.46} r={1.18} />
        <Circle cx={17.29} cy={16.09} r={1.18} />
      </G>

      {/* Pompe : poignée en T, piston et pied */}
      <G
        fill="none"
        stroke={color}
        strokeWidth={lineWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <Path d="M1.8 4.1h7.6 M5.6 4.1v6.1 M1.8 28.9h7.6" />
        <Rect x={3.2} y={10.2} width={4.8} height={17.1} rx={1.4} />

        {/* Flexible qui rejoint le pneu */}
        <Path
          d="M8 24.2h1.1c2 0 1 4.7 4.7 4.7 1.9 0 3.4-.5 4-2.4"
          strokeWidth={lineWidth * 0.8}
        />
      </G>
    </Svg>
  );
}
