module.exports = function (babel){
    plugins: ["nativewind/babel"]
    return{
        presets: [
            ["babel-preset-expo", {jsxImportSource: "nativewind"}],
            "nativewind/babel"
        ]
    }
} 