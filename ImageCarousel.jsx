import { useState, useEffect } from "react";
import { ChevronLeft, ChevronRight, Trash2 } from "lucide-react";

const backendUrl = `https://shop-website-backend-irx9.onrender.com`;
// Normalizes a value for comparison: string, trimmed, lowercase (null/undefined -> "")
const norm = (v) =>
  String(v ?? "")
    .trim()
    .toLowerCase();

/*
  Decides whether an image should be shown for the options currently selected.
  Each image stores:
    - smallProperty:       array of property names (e.g. ["color", "size"])
    - correspondingOption: array (same order) of option arrays (e.g. [["red", "blue"], ["xl"]])
  The image matches only if EVERY one of its properties has a selected option
  that is one of the options saved for that property.
*/
function imageMatchesSelection(image, selected) {
  const props = image.smallProperty || [];

  // An image with no properties has no conditions, so it always matches
  if (props.length === 0) return true;

  // Build a lookup with lowercase property names -> lowercase chosen option
  const chosenByProp = {};
  Object.entries(selected || {}).forEach(([k, v]) => {
    chosenByProp[norm(k)] = norm(v);
  });

  // EVERY property saved on the image must be satisfied by the admin's selection
  return props.every((prop, i) => {
    const chosen = chosenByProp[norm(prop)];

    // Nothing chosen yet for this property -> the image doesn't qualify.
    // (Change to `return true` if you only want to hide on a contradicting choice.)
    if (!chosen) return false;

    // Old data may store a plain string instead of an array, so support both
    const raw = image.correspondingOption?.[i];
    const options = Array.isArray(raw) ? raw : raw ? [raw] : [];

    return options.some((o) => norm(o) === chosen);
  });
}

/*
  ImageCarousel
  -------------
  Shows the images of an item with previous/next navigation, the item's
  description, price and quantity, and an "Add to Cart" form.
  Admins can additionally:
    - delete images
    - edit the description
    - attach/remove property + option conditions to each image
  Customers only see the images that match the options they selected
  (unless they choose to navigate through all the images).
*/
export default function ImageCarousel({
  itemId,
  images,
  setImages,
  properties,
  selectedOptions,
  isAdmin,
  setSelected,
  currentPrice,
  currentQuantity,
  nameOfTheUser,
  email,
  productName,
  itemName,
}) {
  console.log("The images:");
  console.log(images);
  console.log("The first element of images : ");
  console.log(images[0].url);

  // ===================== State =====================

  const [index, setIndex] = useState(0); // index of the image currently displayed

  // Admin form: add a property/option condition to the current image
  const [property, setProperty] = useState("");
  const [correspondingOption, setCorrespondingOption] = useState("");

  // Toggle between "only matching images" and "all images" navigation
  const [navigateThroughAllImages, setNavigateThroughAllImages] = useState(false);
  const [navigateThroughImagesSentence, setNavigateThroughImagesSentence] = useState(
    "Click here to navigate through all the images",
  );

  // Admin form: delete a property (or a single option) from the current image
  const [property2, setProperty2] = useState("");
  const [correspondingOptionToDelete, setCorrespondingOptionToDelete] = useState("");

  const [description, setDescription] = useState(""); // item description (editable by admin)

  // Add-to-cart form
  const [quantityErrorMessage, setQuantityErrorMessage] = useState("");
  const [selectedErrorMessage, setSelectedErrorMessage] = useState("");
  const [quantityRequested, setQuantityRequested] = useState(0);

  // ===================== Backend calls =====================

  // Load the item's description once, when the component mounts
  useEffect(() => {
    const fetchDescription = async () => {
      try {
        const res = await fetch(`${backendUrl}/getItemDescription?component_id=${itemId}`, {
          credentials: "include",
        });

        const data = await res.json();

        if (!res.ok) {
          console.log("Failed to fetch description:", data.message);
          return;
        }

        setDescription(data.description);
      } catch (err) {
        console.log("Error fetching description:", err);
      }
    };

    fetchDescription();
  }, []);

  // Saves the description to the backend (called when the textarea loses focus)
  const handleSaveDescription = async () => {
    try {
      const res = await fetch(`${backendUrl}/updateItemDescription`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          itemComponentID: itemId,
          description: description,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        console.log("Failed to update description:", data.message);
        return;
      }

      console.log("Description saved successfully");
    } catch (err) {
      console.log("Error saving description:", err);
    }
  };

  /*
    Admin: removes a property (or just one option of it) from the current image.
      - property only          -> removes the property and all its options
      - property + option      -> removes only that option
                                  (and the property too if it was the last option)
  */
  const handleDeleteOption = async () => {
    console.log("The handleDeleteOption function was entered");
    const prop = property2.trim();
    const option = correspondingOptionToDelete.trim();

    // A property name is always required
    if (!prop) return;

    const currentImage = images[index];

    // Copy the arrays (wrap old plain-string entries in arrays so old data still works)
    const smallProperty = [...(currentImage.smallProperty || [])];
    const options = (currentImage.correspondingOption || []).map((o) =>
      Array.isArray(o) ? [...o] : o ? [o] : [],
    );

    // Find the property (case-insensitive)
    const propIndex = smallProperty.findIndex((p) => norm(p) === norm(prop));
    if (propIndex === -1) {
      console.log("This property doesn't exist on this image");
      return;
    }

    if (!option) {
      // CASE 1: property only -> remove the property and its whole options array
      smallProperty.splice(propIndex, 1);
      options.splice(propIndex, 1);
    } else {
      // CASE 2: property + option -> remove just that option
      const propOptions = options[propIndex] || [];
      const optionIndex = propOptions.findIndex((o) => norm(o) === norm(option));

      if (optionIndex === -1) {
        console.log("This option doesn't exist for this property");
        return;
      }

      propOptions.splice(optionIndex, 1);

      // It was the last option -> remove the property and its (now empty) array too
      if (propOptions.length === 0) {
        smallProperty.splice(propIndex, 1);
        options.splice(propIndex, 1);
      }
    }

    // The image as it should look after the deletion
    const updatedImage = {
      ...currentImage,
      smallProperty,
      correspondingOption: options,
    };

    try {
      const res = await fetch(`${backendUrl}/deleteItemImageOption`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          itemComponentID: itemId,
          imageIndex: index,
          smallProperty: prop,
          correspondingOption: option, // "" means delete the whole property
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        console.log("Failed to delete option:", data.message);
        return;
      }
      console.log("The option was deleted successfully");
      // Only update local state after the DB update succeeds
      setImages((prevImages) => {
        const updated = [...prevImages];
        updated[index] = updatedImage;
        return updated;
      });

      // Clear the delete form
      setProperty2("");
      setCorrespondingOptionToDelete("");
    } catch (err) {
      console.log("Error deleting option:", err);
    }
  };

  // ===================== Selected options =====================

  console.log("The properties i got from the item are: ");
  console.log(properties);
  console.log("The selectedOptions i got from the item are: ");
  console.log(selectedOptions);

  // Builds { propertyName: chosenOption } from the dropdowns, skipping properties
  // with nothing chosen, and sorted by name length then alphabetically
  // (so the key order is always the same, e.g. for comparing cart items)
  const selected = Object.fromEntries(
    properties
      .map((prop, i) => [prop.property, selectedOptions[i]])
      .filter(([, value]) => value !== "")
      .sort(([a], [b]) => a.length - b.length || a.localeCompare(b)),
  );

  // Validates the quantity and the selected options, then sends the item to the cart
  const addToCart = async () => {
    console.log("The addToCart function was entered");

    // Validate the requested quantity
    if (quantityRequested === 0)
      setQuantityErrorMessage("Set a quantity to proceed adding your product to cart");
    else if (quantityRequested > currentQuantity)
      setQuantityErrorMessage("The quantity you are requesting is higher than what's available in the stock");
    else setQuantityErrorMessage("");

    // Every property must have an option selected
    if (selectedOptions.includes(""))
      setSelectedErrorMessage("Select all options to proceed adding your product to cart");
    else setSelectedErrorMessage("");

    // Stop here if anything is invalid
    if (quantityRequested === 0 || selectedOptions.includes("") || quantityRequested > currentQuantity)
      return;

    try {
      // use the same base URL your other requests use
      const response = await fetch(`${backendUrl}/addItemToCart`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          nameOfTheUser,
          email,
          selected,
          currentPrice: Number(currentPrice),
          quantityRequested: Number(quantityRequested),
          currentQuantity: Number(currentQuantity),
          itemId: itemId,
          productName: itemName,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        console.log("Failed to add to cart:", data.message);
        alert(data.message);
        return;
      }
      alert("The product was added to the cart successfully");
      console.log("Added to cart:", data.item);
      // show your success message / reset the form here
    } catch (err) {
      console.log("Error adding to cart:", err);
    }
  };

  console.log("selected becomes: ");
  console.log(selected);

  // Share the selection with the parent whenever the dropdowns change
  useEffect(() => {
    setSelected(selected);
  }, [properties, selectedOptions]);

  // ===================== Which images are visible =====================

  // visibleImages[i] is true when image i matches the current selection
  const visibleImages = (images || []).map((image) => imageMatchesSelection(image, selected));
  console.log("visibleImages becomes: ");
  console.log(visibleImages);

  const navMap = new Map(); // image index -> [previousVisibleIndex, nextVisibleIndex]
  let prev = null; // last visible index found so far
  let firstIndexVisible = -1; // index of the first visible image (-1 = none)

  // When the selection or the images change, jump to the first visible image
  useEffect(() => {
    if (firstIndexVisible !== -1) {
      setIndex(firstIndexVisible);
    }
  }, [selectedOptions, images]);

  // Build the previous/next links between the visible images
  for (let i = 0; i < images.length; i++) {
    if (visibleImages[i]) {
      if (firstIndexVisible === -1) firstIndexVisible = i;

      // Previous is known, next is not known yet
      navMap.set(i, [prev, null]);

      // Now that we found the next visible image, fill in the previous one's "next"
      if (prev !== null) {
        navMap.set(prev, [navMap.get(prev)[0], i]);
      }

      prev = i;
    }
  }

  //I want you to merge the below
  //I want the first part to be applied if navigateThroughAllImages is false
  //I want the second part to be applied if navigateThroughAllImages is true

  // Previous / next image:
  //   - all images mode: cycles through every image
  //   - otherwise: follows navMap (only the images matching the selection)
  const goPrev = () =>
    setIndex((i) =>
      navigateThroughAllImages ? (i === 0 ? images.length - 1 : i - 1) : (navMap.get(i)?.[0] ?? i),
    );
  const goNext = () =>
    setIndex((i) =>
      navigateThroughAllImages ? (i === images.length - 1 ? 0 : i + 1) : (navMap.get(i)?.[1] ?? i),
    );

  /*
    Admin: adds a property + option condition to the current image.
    If the property already exists the option is added to it (duplicates are skipped),
    otherwise a new property is created with this option.
  */
  const handleAddProperty = async () => {
    const prop = property.trim();
    const option = correspondingOption.trim();
    if (!prop || !option) return;

    const currentImage = images[index];

    // Copy the arrays. Wrapping old string entries in an array keeps old data working.
    const smallProperty = [...(currentImage.smallProperty || [])];
    const options = (currentImage.correspondingOption || []).map((o) => (Array.isArray(o) ? [...o] : [o]));

    // Does this property already exist? (case-insensitive)
    const propIndex = smallProperty.findIndex((p) => p.toLowerCase() === prop.toLowerCase());

    if (propIndex !== -1) {
      // Property exists: add the option to the same index (skip duplicates)
      const alreadyExists = options[propIndex].some((o) => o.toLowerCase() === option.toLowerCase());
      if (alreadyExists) {
        console.log("This option already exists for this property");
        return;
      }
      options[propIndex].push(option);
    } else {
      // New property: add it with its first option
      smallProperty.push(prop);
      options.push([option]);
    }

    // The image as it should look after the addition
    const updatedImage = {
      ...currentImage,
      smallProperty,
      correspondingOption: options,
    };

    try {
      const res = await fetch(`${backendUrl}/updateItemImageProperty`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          itemComponentID: itemId,
          imageIndex: index,
          smallProperty: prop,
          correspondingOption: option,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        console.log("Failed to update image properties:", data.message);
        return;
      }

      // Only update local state after the DB update succeeds
      setImages((prevImages) => {
        const updated = [...prevImages];
        updated[index] = updatedImage;
        return updated;
      });

      // Clear the add form
      setProperty("");
      setCorrespondingOption("");
    } catch (err) {
      console.log("Error updating image properties:", err);
    }
  };

  // Nothing to show when there are no images
  if (!images || images.length === 0) {
    return (
      <div className="min-h-screen bg-neutral-950 flex items-center justify-center p-6">
        <p className="text-neutral-300 text-sm">No images to display</p>
      </div>
    );
  }

  // Admin: deletes the image at deleteIndex and keeps the displayed index valid
  const handleDeleteImage = async (deleteIndex) => {
    try {
      console.log("The handleDeleteImage is entered");
      const res = await fetch(`${backendUrl}/deleteItemImage`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ itemComponentID: itemId, imageIndex: deleteIndex }),
      });

      const data = await res.json();

      if (!res.ok) {
        console.log("Failed to delete image:", data.message);
        return;
      }

      // Only update local state after the DB delete succeeds
      setImages((prevImages) => {
        const updated = prevImages.filter((_, i) => i !== deleteIndex);

        // Adjust the displayed index so it still points to a valid image
        setIndex((prevIndex) => {
          if (updated.length === 0) return 0;
          if (deleteIndex < prevIndex) return prevIndex - 1;
          if (prevIndex >= updated.length) return updated.length - 1;
          return prevIndex;
        });

        return updated;
      });
    } catch (err) {
      console.log("Error deleting image:", err);
    }
  };

  // Nothing to show when there are no images
  if (!images || images.length === 0) {
    return (
      <div className="min-h-screen bg-neutral-950 flex items-center justify-center p-6">
        <p className="text-neutral-300 text-sm">No images to display</p>
      </div>
    );
  }

  /*
  let prev;
  let firstIndexVisible=-1;
  for i in images{
     if(visibleImages[i]==="true"){
            if(firstIndexVisible===-1)
              firstIndexVisible=i;
            map.set(i,[prev,?]);
            if(prev!==null)
              map.set(prev,[?,i]);
            prev=i;
     }
}
     map.set(firstIndexVisible, prev, ?);
     map.set(prev, ?, firstIndexVisible);
*/

  // navMap: image index -> [previousVisibleIndex, nextVisibleIndex] (circular)

  // Close the circle: first visible's prev = last visible, last visible's next = first visible
  if (firstIndexVisible !== -1) {
    navMap.set(firstIndexVisible, [prev, navMap.get(firstIndexVisible)[1]]);
    navMap.set(prev, [navMap.get(prev)[0], firstIndexVisible]);
  }

  console.log("navMap becomes: ");
  console.log(navMap);

  // ===================== Rendering =====================

  return (
    <div className="min-h-screen bg-neutral-950 flex items-center justify-center p-6">
      {/* CHANGED: max-w-xs -> w-48 (320px -> 192px) to shrink overall width further */}
      <div
        style={{
          fontSize: "20px",
          fontWeight: "bold",
        }}
        className="w-48"
      >
        {/* Image viewer: shown if some image matches, or when navigating through all images */}
        {((firstIndexVisible !== -1 && !navigateThroughAllImages) || navigateThroughAllImages) && (
          <div className="relative rounded-lg overflow-hidden bg-neutral-900 aspect-[4/3]">
            {console.log("the url is: " + images[index].url)}
            <div
              style={{
                display: "flex",
              }}
            >
              {/* The current image */}
              {
                <img
                  src={images[index].url}
                  height={"400px"}
                  width={"400px"}
                  className="w-full h-full object-cover"
                />
              }

              {/* Side panel: property/option pairs (admin), description, price and quantity */}
              <div style={{ marginLeft: "20px" }} className="mt-2 flex flex-col gap-1">
                {/* Display the property/option pairs for this image */}
                {(images[index].smallProperty || []).map((prop, i) => {
                  const raw = images[index].correspondingOption?.[i];
                  const options = Array.isArray(raw) ? raw : raw ? [raw] : [];

                  return (
                    isAdmin && (
                      <div key={i} className="flex items-center gap-2 text-xs text-neutral-300">
                        <span className="px-2 py-0.5 rounded bg-neutral-800">{prop}</span>
                        <span className="text-neutral-500">:</span>
                        <span className="px-2 py-0.5 rounded bg-neutral-800">[{options.join(", ")}]</span>
                      </div>
                    )
                  );
                })}

                {/* Item description: editable by the admin, read-only for customers; saved on blur */}
                <p>{itemName}</p>
                <textarea
                  maxLength={250}
                  style={{
                    marginTop: "auto",
                    marginBottom: "40px",
                    background: "none",
                    border: "none",
                    fontWeight: "bold",
                    fontSize: "16px",
                    height: "200px",
                    resize: isAdmin ? "both" : "none",
                  }}
                  type="text"
                  placeholder={isAdmin ? "Type Something..." : ""}
                  value={description}
                  readOnly={!isAdmin}
                  onChange={(e) => {
                    setDescription(e.target.value);
                  }}
                  onBlur={handleSaveDescription}
                />
                <p>PRICE: {currentPrice} $</p>
                {currentQuantity ? <p>QUANTITY: {currentQuantity}</p> : <p>QUANTITY: 0</p>}
              </div>
            </div>

            {/* CHANGED: button size w-10 h-10 -> w-7 h-7, icon size 22 -> 16, inset left-3/right-3 -> left-1.5/right-1.5 */}
            {/* Previous image */}
            <button
              onClick={goPrev}
              aria-label="Previous image"
              className="absolute left-1.5 top-1/2 -translate-y-1/2 flex items-center justify-center w-7 h-7 rounded-full bg-black/40 hover:bg-black/60 text-white transition-colors focus:outline-none focus:ring-2 focus:ring-white/70"
            >
              <ChevronLeft size={16} />
            </button>

            {/* Next image */}
            <button
              onClick={goNext}
              aria-label="Next image"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 flex items-center justify-center w-7 h-7 rounded-full bg-black/40 hover:bg-black/60 text-white transition-colors focus:outline-none focus:ring-2 focus:ring-white/70"
            >
              <ChevronRight size={16} />
            </button>

            {/* Delete the current image */}
            <button
              onClick={() => handleDeleteImage(index)}
              aria-label="Delete this image"
              className="absolute top-1.5 right-1.5 flex items-center justify-center w-7 h-7 rounded-full bg-red-600/80 hover:bg-red-600 text-white transition-colors focus:outline-none focus:ring-2 focus:ring-white/70"
            >
              <Trash2 size={14} />
            </button>
          </div>
        )}

        {/* Toggle between navigating through all images and only the matching ones */}
        <button
          className="allImages"
          onClick={() => {
            if (navigateThroughImagesSentence === "Click here to navigate through all the images") {
              setNavigateThroughImagesSentence(
                "Click here to navigate through the images that satisify the selected options",
              );
              setNavigateThroughAllImages(true);
            } else {
              setNavigateThroughImagesSentence("Click here to navigate through all the images");
              setNavigateThroughAllImages(false);
              if (firstIndexVisible !== -1) setIndex(firstIndexVisible);
            }
          }}
        >
          {navigateThroughImagesSentence}
        </button>

        {/* CHANGED: text-sm -> text-xs, mt-4 -> mt-3, to match the smaller frame */}
        <div className="flex items-center justify-between mt-3 px-1">
          <p className="text-neutral-300 text-xs">{images[index].caption}</p>

          {/* Add-to-cart form */}
          <div className="addToCartDiv">
            <label>
              Select the quantity you want:{" "}
              <input
                type="number"
                value={quantityRequested}
                min={0}
                onChange={(e) => {
                  e.target.value >= 0 && setQuantityRequested(e.target.value);
                }}
              />
            </label>
            <button
              onClick={() => {
                addToCart();
              }}
            >
              Add to Cart
            </button>
          </div>
          <p style={{ color: "red" }}>{quantityErrorMessage}</p>
          <p style={{ color: "red" }}>{selectedErrorMessage}</p>
        </div>

        {/* Admin-only forms: add / delete property-option conditions for the current image */}
        {isAdmin && (
          <div>
            <p>This image appears when the following properties and options are selected</p>
            <label>
              Property:{" "}
              <input
                value={property}
                onChange={(e) => {
                  setProperty(e.target.value);
                }}
              />
            </label>
            <label
              style={{
                marginLeft: "10px",
              }}
            >
              Corresponding Option:{" "}
              <input
                value={correspondingOption}
                onChange={(e) => {
                  setCorrespondingOption(e.target.value);
                }}
              />
            </label>
            <button
              onClick={() => {
                handleAddProperty();
              }}
            >
              Add them
            </button>

            <p>Delete a certain option: </p>
            <label>
              Property:{" "}
              <input
                value={property2}
                onChange={(e) => {
                  setProperty2(e.target.value);
                }}
              />
            </label>
            <label
              style={{
                marginLeft: "10px",
              }}
            >
              Corresponding Option:{" "}
              <input
                value={correspondingOptionToDelete}
                onChange={(e) => {
                  setCorrespondingOptionToDelete(e.target.value);
                }}
              />
            </label>
            <button
              onClick={() => {
                handleDeleteOption();
              }}
            >
              Delete the option
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
