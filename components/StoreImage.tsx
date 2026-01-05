import React, { useState } from 'react';
import { View, Image, ActivityIndicator, StyleProp, ImageStyle, ViewStyle, StyleSheet } from 'react-native';

interface StoreImageProps {
    uri: string;
    style?: StyleProp<ImageStyle>;
    containerStyle?: StyleProp<ViewStyle>;
}

export const StoreImage = ({ uri, style, containerStyle }: StoreImageProps) => {
    const [loading, setLoading] = useState(false);

    return (
        <View style={[styles.container, containerStyle]}>
            <Image
                key={uri} // Force remount when URI changes
                source={{ uri }}
                style={style}
                onLoadStart={() => setLoading(true)}
                onLoadEnd={() => setLoading(false)}
                onError={() => setLoading(false)}
            />
            {loading && (
                <View style={[styles.loadingOverlay, { borderRadius: (style as any)?.borderRadius || 0 }]}>
                    <ActivityIndicator size="small" color="#1a73e8" />
                </View>
            )}
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        overflow: 'hidden',
        width: '100%',
        height: '100%',
    },
    loadingOverlay: {
        ...StyleSheet.absoluteFillObject,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: 'rgba(240, 240, 240, 0.7)',
    },
});
