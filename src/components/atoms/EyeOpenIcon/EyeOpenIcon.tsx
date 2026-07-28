import React from 'react';
import Svg, { Path } from 'react-native-svg';
import { colors } from '../../../theme';
import type { ViewStyle } from 'react-native';

export interface EyeOpenIconProps {
  size?: number;
  color?: string;
  style?: ViewStyle;
}

const EyeOpenIcon: React.FC<EyeOpenIconProps> = ({
  size = 20,
  color = colors.text_primary,
  style,
}) => {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" style={style}>
      <Path
        d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      <Circle
        cx="12"
        cy="12"
        r="3"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </Svg>
  );
};

export default EyeOpenIcon;