import FormField from "@/components/forms/FormField"
import SelectField from "@/components/forms/SelectField"
import { Button } from "@/components/ui/button"
import { todayDateString } from "@/lib/format"

// The filter box. The page applies the values only when the form is submitted, so typing doesn't send a request on every key press.
export default function ShopFilters({ values, onChange, onApply, onClear }) {
    function updateField(event) {
        const { name, value } = event.target
        onChange({ ...values, [name]: value })
    }

    function handleSubmit(event) {
        event.preventDefault()
        onApply()
    }

    return (
        <form
            onSubmit={handleSubmit}
            aria-labelledby="shop-filters-title"
            className="grid gap-4 border border-white/10 bg-[#111111] p-5"
        >
            <div className="flex items-center justify-between gap-4">
                <h2 id="shop-filters-title" className="text-lg font-semibold">
                    Filters
                </h2>
                <button
                    type="button"
                    onClick={onClear}
                    className="text-xs text-[#a1a1a1] underline-offset-4 hover:text-[#e8e5dc] hover:underline"
                >
                    Clear all
                </button>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
                <FormField
                    id="shop-search"
                    name="search"
                    label="Shop or brand"
                    type="search"
                    placeholder="e.g. Yamaha"
                    value={values.search}
                    onChange={updateField}
                />
                <FormField
                    id="shop-location"
                    name="location"
                    label="Location"
                    placeholder="City or area"
                    value={values.location}
                    onChange={updateField}
                />
                <FormField
                    id="shop-service"
                    name="service"
                    label="Service"
                    placeholder="e.g. Tire"
                    value={values.service}
                    onChange={updateField}
                />
                <SelectField
                    id="shop-rating"
                    name="rating"
                    label="Rating"
                    value={values.rating}
                    onChange={updateField}
                >
                    <option value="">Any rating</option>
                    <option value="3">3 stars and up</option>
                    <option value="4">4 stars and up</option>
                    <option value="4.5">4.5 stars and up</option>
                </SelectField>
                <FormField
                    id="shop-date"
                    name="date"
                    label="Open on"
                    type="date"
                    min={todayDateString()}
                    value={values.date}
                    onChange={updateField}
                />
            </div>

            <Button type="submit" className="h-11 justify-self-start rounded-none bg-[#842830] px-6 text-white hover:bg-[#9b303a]">
                Apply filters
            </Button>
        </form>
    )
}