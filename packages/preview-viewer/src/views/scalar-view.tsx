/** The Scalar view: the generated reference, edge to edge below the header. */

/** The generated Scalar page in a frame. */
export const ScalarView = ({ src }: { readonly src: string }) => (
  <iframe
    className="block min-h-0 w-full flex-1 border-0 bg-white"
    src={src}
    title="Scalar API reference"
  />
)
