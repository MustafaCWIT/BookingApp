import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

export const MapComponent = ({ style, children }: any) => {
    return (
        <View style={[style, styles.webMapPlaceholder]}>
            <Text style={styles.webMapText}>Maps are not available in web preview.</Text>
            <Text style={styles.webMapSubtext}>Please use the mobile app to view and interact with the map.</Text>
            {/* 
          If you want to support maps on web, you can integrate 
          google-maps-react or react-scripts-google-maps here.
      */}
        </View>
    );
};

export const MapMarker = () => {
    return null;
};

const styles = StyleSheet.create({
    webMapPlaceholder: {
        backgroundColor: '#f0f2f5',
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: '#ddd',
        borderRadius: 8,
        padding: 20,
    },
    webMapText: {
        fontSize: 16,
        fontWeight: '600',
        color: '#666',
        textAlign: 'center',
    },
    webMapSubtext: {
        fontSize: 12,
        color: '#999',
        textAlign: 'center',
        marginTop: 8,
    },
});
