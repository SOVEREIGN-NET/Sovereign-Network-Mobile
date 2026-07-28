import React from 'react';
import Svg, { Path, Circle } from 'react-native-svg';
import { colors } from '../../../theme';
import type { ViewStyle } from 'react-native';

export interface EyeClosedIconProps {
  size?: number;
  color?: string;
  style?: ViewStyle;
}

const EyeClosedIcon: React.FC<EyeClosedIconProps> = ({
  size = 20,
  color = colors.text_primary,
  style,
}) => {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" style={style}>
      <Path
        d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      <Path
        d="M1 1l22 22"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        fill="none"
      />
    </Svg>
  );
};

export default EyeClosedIcon;