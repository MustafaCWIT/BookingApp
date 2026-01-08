import React from 'react';
import MapView, { Marker, MapViewProps, MapMarkerProps } from 'react-native-maps';

interface MapComponentProps extends MapViewProps {
    children?: React.ReactNode;
}

export const MapComponent: React.FC<MapComponentProps> = ({ children, ...props }) => {
    return <MapView {...props}>{children}</MapView>;
};

export const MapMarker: React.FC<MapMarkerProps> = (props) => {
    return <Marker {...props} />;
};
