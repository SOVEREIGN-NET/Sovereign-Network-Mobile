import React from 'react';
import Svg, { Circle, Path } from 'react-native-svg';
import { colors } from '../../theme';
import type { ViewStyle } from 'react-native';

export interface SearchIconProps {
  size?: number;
  color?: string;
  style?: ViewStyle;
}

const SearchIcon: React.FC<SearchIconProps> = ({
  size = 20,
  color = colors.text_primary,
  style,
}) => {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" style={style}>
      <Circle
        cx="10"
        cy="10"
        r="7"
        stroke={color}
        strokeWidth={2}
        fill="none"
      />
      <Path
        d="M15 15l6 6"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        fill="none"
      />
    </Svg>
  );
};

export default SearchIcon;