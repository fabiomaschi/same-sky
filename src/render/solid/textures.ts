import { Color, DataTexture, SRGBColorSpace, TextureLoader, type IUniform, type Texture } from 'three';

/** Loads maps into uniforms. A plain colour stands in until (or in case) a map is missing. */
export class MapLoader {
  private readonly loader = new TextureLoader();
  private readonly pending: Promise<void>[] = [];

  constructor(private readonly anisotropy: number) {}

  /** `placeholder` is a CSS colour, or null for fully transparent. */
  uniform(url: string, placeholder: string | null): IUniform<Texture> {
    const uniform: IUniform<Texture> = { value: plain(placeholder) };
    this.pending.push(this.loader.loadAsync(url).then((map) => {
      map.colorSpace = SRGBColorSpace;
      map.anisotropy = this.anisotropy;
      uniform.value.dispose();
      uniform.value = map;
    }, () => { console.warn(`Map not found: ${url}`); }));
    return uniform;
  }

  get ready(): Promise<void> { return Promise.all(this.pending).then(() => undefined); }
}

function plain(color: string | null): Texture {
  const [r, g, b] = color === null ? [0, 0, 0] : new Color(color).convertLinearToSRGB().toArray();
  const texture = new DataTexture(new Uint8Array([r * 255, g * 255, b * 255, color === null ? 0 : 255]), 1, 1);
  texture.colorSpace = SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}
